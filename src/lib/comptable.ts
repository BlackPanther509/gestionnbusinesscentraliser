import type Anthropic from "@anthropic-ai/sdk";
import { db } from "./db";
import { anthropic, AI_MODEL } from "./ai";
import { getConfig, setConfig } from "./config";
import { sendEmail, emailLayout } from "./email";
import { appUrl } from "./config";
import { catColor, LEGACY_CATEGORY, PERSONAL_CATEGORIES, eur } from "./utils";

// ───────── Conversion en euros (comptes Mercury en dollars) ─────────

/** Taux du jour (BCE via frankfurter.app), mis en cache 12 h ; repli prudent si indisponible. */
export async function fxToEur(currency: string) {
  const cur = (currency || "EUR").toUpperCase();
  if (cur === "EUR") return 1;
  const key = `FX_${cur}_EUR`;
  const cached = await getConfig(key);
  if (cached) {
    const [rate, at] = cached.split("|");
    if (Date.now() - Number(at) < 12 * 36e5 && Number(rate) > 0) return Number(rate);
  }
  try {
    const r = await fetch(`https://api.frankfurter.app/latest?from=${cur}&to=EUR`, { signal: AbortSignal.timeout(8000) });
    const j = (await r.json()) as { rates?: { EUR?: number } };
    if (j.rates?.EUR) { await setConfig(key, `${j.rates.EUR}|${Date.now()}`); return j.rates.EUR; }
  } catch { /* hors ligne : dernier taux connu */ }
  return cached ? Number(cached.split("|")[0]) : cur === "USD" ? 0.92 : 1;
}

export type Tx = { id: string; date: Date; amount: number; eur: number; label: string; counterparty: string | null; category: string; currency: string; account: string };

/** Opérations d'une période, montants convertis en euros, catégories harmonisées. */
export async function loadTransactions(from: Date, to = new Date()): Promise<Tx[]> {
  const rows = await db.transaction.findMany({ where: { date: { gte: from, lt: to } }, include: { account: { select: { currency: true, name: true } } }, orderBy: { date: "desc" } });
  const rates = new Map<string, number>();
  for (const c of new Set(rows.map((r) => r.account?.currency || "EUR"))) rates.set(c, await fxToEur(c));
  return rows.map((r) => {
    const currency = r.account?.currency || "EUR";
    const cat = r.category ? LEGACY_CATEGORY[r.category] || r.category : "À catégoriser";
    return { id: r.id, date: r.date, amount: r.amount, eur: Math.round(r.amount * (rates.get(currency) || 1) * 100) / 100, label: r.label, counterparty: r.counterparty, category: cat, currency, account: r.account?.name || "—" };
  });
}

const isSpend = (t: Tx) => t.eur < 0 && t.category !== "Transfert interne";
const isIncome = (t: Tx) => t.eur > 0 && t.category !== "Transfert interne";

/** Marchand lisible à partir du libellé bancaire (« CB CARREFOUR 12/03 PARIS » → « carrefour »). */
export function merchantOf(t: Pick<Tx, "label" | "counterparty">) {
  const raw = (t.counterparty || t.label || "").toLowerCase();
  return raw.replace(/\b(cb|carte|prlv|prélèvement|prelevement|sepa|vir|virement|paiement|achat|deposit from|card|pos)\b/g, " ")
    .replace(/[0-9]{2}[/.-][0-9]{2}([/.-][0-9]{2,4})?/g, " ").replace(/[*#:,]|\d{4,}/g, " ").replace(/\s+/g, " ").trim().split(" ").slice(0, 3).join(" ") || "inconnu";
}

/** Abonnements détectés : même marchand, montant proche, au moins 2 mois différents. */
export function detectSubscriptions(txs: Tx[]) {
  const groups = new Map<string, Tx[]>();
  // seuls les postes qui ressemblent à un abonnement (pas les impôts, la pub, les freelances ni les courses)
  const SUB_CATS = ["Logiciels & abonnements", "Abonnements perso", "Logement & factures", "Frais bancaires", "Santé & sport", "Formation", "À catégoriser", "Autre"];
  for (const t of txs.filter((x) => isSpend(x) && SUB_CATS.includes(x.category))) {
    const k = merchantOf(t);
    groups.set(k, [...(groups.get(k) || []), t]);
  }
  const subs: { merchant: string; monthly: number; count: number; last: Date; next: Date; category: string }[] = [];
  for (const [merchant, list] of groups) {
    const months = new Set(list.map((t) => t.date.toISOString().slice(0, 7)));
    if (months.size < 2) continue;
    const amounts = list.map((t) => -t.eur).sort((a, b) => a - b);
    const med = amounts[Math.floor(amounts.length / 2)];
    const similar = amounts.filter((a) => Math.abs(a - med) <= Math.max(1, med * 0.15)).length;
    if (similar < 2 || list.length / months.size > 3) continue; // achats fréquents (courses…) ≠ abonnement
    const last = list.reduce((a, b) => (a.date > b.date ? a : b));
    subs.push({ merchant, monthly: Math.round(med * 100) / 100, count: list.length, last: last.date, next: new Date(last.date.getTime() + 30 * 864e5), category: last.category });
  }
  return subs.sort((a, b) => b.monthly - a.monthly);
}

/** Analyse complète des dépenses d'une période. */
export async function spending(days = 30) {
  const from = new Date(Date.now() - days * 864e5);
  const txs = await loadTransactions(from);
  const year = await loadTransactions(new Date(Date.now() - 365 * 864e5));
  const spend = txs.filter(isSpend);
  const total = -spend.reduce((s, t) => s + t.eur, 0);
  const income = txs.filter(isIncome).reduce((s, t) => s + t.eur, 0);
  const byCat = new Map<string, number>();
  for (const t of spend) byCat.set(t.category, (byCat.get(t.category) || 0) - t.eur);
  const categories = [...byCat].map(([name, value]) => ({ name, value: Math.round(value), color: catColor(name), personal: PERSONAL_CATEGORIES.includes(name) })).sort((a, b) => b.value - a.value);
  const personal = categories.filter((c) => c.personal).reduce((s, c) => s + c.value, 0);
  const byMerchant = new Map<string, { merchant: string; total: number; count: number; category: string }>();
  for (const t of spend) {
    const k = merchantOf(t);
    const r = byMerchant.get(k) || { merchant: k, total: 0, count: 0, category: t.category };
    r.total -= t.eur; r.count++; byMerchant.set(k, r);
  }
  const merchants = [...byMerchant.values()].sort((a, b) => b.total - a.total).slice(0, 12);
  const subs = detectSubscriptions(year.filter((t) => t.date > new Date(Date.now() - 120 * 864e5)));
  // 12 derniers mois, empilés par catégorie
  const monthsKeys = Array.from({ length: 12 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 11 + i); return d.toISOString().slice(0, 7); });
  const topCats = [...new Set(year.filter(isSpend).map((t) => t.category))];
  const monthly = monthsKeys.map((k) => {
    const row: Record<string, string | number> = { mois: new Date(k + "-01").toLocaleDateString("fr-FR", { month: "short" }) };
    for (const c of topCats) row[c] = Math.round(-year.filter((t) => isSpend(t) && t.category === c && t.date.toISOString().slice(0, 7) === k).reduce((s, t) => s + t.eur, 0));
    row.revenus = Math.round(year.filter((t) => isIncome(t) && t.date.toISOString().slice(0, 7) === k).reduce((s, t) => s + t.eur, 0));
    return row;
  });
  return { days, total: Math.round(total), income: Math.round(income), personal: Math.round(personal), business: Math.round(total - personal), categories, merchants, subs, subsMonthly: Math.round(subs.reduce((s, x) => s + x.monthly, 0)), monthly, topCats, txs: spend.slice(0, 40), uncategorized: txs.filter((t) => t.category === "À catégoriser").length };
}

// ───────── Comptable IA ─────────

const TOOLS: Anthropic.Beta.BetaTool[] = [
  { name: "analyse_depenses", description: "Dépenses d'une période : total, pro vs perso, par catégorie, par marchand, revenus.", input_schema: { type: "object", properties: { jours: { type: "integer", description: "Période en jours (défaut 30)" } } } },
  { name: "abonnements", description: "Abonnements récurrents détectés (marchand, coût mensuel, prochain prélèvement estimé).", input_schema: { type: "object", properties: {} } },
  { name: "operations", description: "Liste d'opérations bancaires filtrées (recherche dans le libellé, catégorie, période).", input_schema: { type: "object", properties: { recherche: { type: "string" }, categorie: { type: "string" }, jours: { type: "integer" }, limite: { type: "integer" } } } },
  { name: "comparaison_mensuelle", description: "Dépenses par catégorie et revenus mois par mois sur 12 mois.", input_schema: { type: "object", properties: {} } },
  { name: "soldes", description: "Soldes des comptes bancaires connectés (Mercury, Airwallex…), convertis en euros.", input_schema: { type: "object", properties: {} } },
];

async function runTool(name: string, input: Record<string, unknown>) {
  const days = typeof input.jours === "number" && input.jours > 0 ? Math.min(730, Math.round(input.jours)) : 30;
  switch (name) {
    case "analyse_depenses": { const s = await spending(days); return { jours: days, total_depenses: s.total, revenus: s.income, perso: s.personal, pro: s.business, categories: s.categories, top_marchands: s.merchants }; }
    case "abonnements": { const s = await spending(30); return { abonnements: s.subs, total_mensuel: s.subsMonthly }; }
    case "comparaison_mensuelle": return (await spending(30)).monthly;
    case "soldes": {
      const accs = await db.bankAccount.findMany();
      return await Promise.all(accs.map(async (a) => ({ compte: a.name, devise: a.currency, solde: a.balance, solde_eur: a.balance != null ? Math.round(a.balance * (await fxToEur(a.currency))) : null, synchro: a.lastSyncAt })));
    }
    case "operations": {
      const q = String(input.recherche || "").toLowerCase(), cat = String(input.categorie || "");
      const txs = (await loadTransactions(new Date(Date.now() - days * 864e5))).filter((t) => (!q || `${t.label} ${t.counterparty || ""}`.toLowerCase().includes(q)) && (!cat || t.category === cat));
      return txs.slice(0, typeof input.limite === "number" ? Math.min(200, input.limite) : 60).map((t) => ({ date: t.date.toISOString().slice(0, 10), montant_eur: t.eur, devise: t.currency, libelle: t.label, contrepartie: t.counterparty, categorie: t.category, compte: t.account }));
    }
  }
  return { erreur: "outil inconnu" };
}

const SYSTEM = `Tu es le comptable personnel et le conseiller financier de l'entrepreneur (dépenses pro ET perso).
Tu as accès à ses comptes bancaires en direct via tes outils. Avant d'affirmer un chiffre, appelle l'outil qui le donne.
Réponds en français, clairement : constat chiffré (en euros), ce qui est anormal ou évitable, puis 1 à 3 conseils concrets (abonnements à couper, postes à plafonner, budget mensuel conseillé, provision pour impôts/charges).
Distingue toujours le pro (déductible, à justifier) du perso. Sois bref et direct.`;

export async function comptableChat(history: { role: "user" | "assistant"; content: string }[]) {
  const client = await anthropic();
  const messages: Anthropic.Beta.BetaMessageParam[] = history.map((m) => ({ role: m.role, content: m.content }));
  for (let i = 0; i < 8; i++) {
    const res = await client.beta.messages.stream({
      model: AI_MODEL, max_tokens: 6000, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      output_config: { effort: "medium" }, system: `${SYSTEM}\nNous sommes le ${new Date().toLocaleDateString("fr-FR")}.`, tools: TOOLS, messages,
    }).finalMessage();
    if (res.stop_reason === "refusal") throw new Error("Claude a refusé cette demande.");
    if (res.stop_reason === "tool_use" || res.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: res.content });
      if (res.stop_reason === "pause_turn") continue;
      const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      for (const b of res.content) if (b.type === "tool_use") {
        let content: string;
        try { content = JSON.stringify(await runTool(b.name, (b.input || {}) as Record<string, unknown>)); } catch (e) { content = JSON.stringify({ erreur: (e as Error).message }); }
        results.push({ type: "tool_result", tool_use_id: b.id, content: content.slice(0, 30000) });
      }
      messages.push({ role: "user", content: results });
      continue;
    }
    return res.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("").trim();
  }
  throw new Error("Le comptable IA n'a pas pu conclure.");
}

// ───────── Compte rendu hebdomadaire par email ─────────

/** Semaine écoulée (lundi → dimanche) : chaque opération jour par jour, totaux, catégories et avis du comptable IA. */
export async function sendWeeklyReport(force = false) {
  const end = new Date(); end.setHours(0, 0, 0, 0);
  const day = end.getDay(); // 0 = dimanche
  end.setDate(end.getDate() - ((day + 6) % 7)); // lundi de cette semaine, 00 h
  const start = new Date(end.getTime() - 7 * 864e5);
  const weekKey = start.toISOString().slice(0, 10);
  if (!force && (await getConfig("WEEKLY_REPORT_SENT")) === weekKey) return "déjà envoyé cette semaine";
  const owner = await db.user.findFirst({ where: { role: "ADMIN" }, orderBy: { createdAt: "asc" } });
  if (!owner) return "aucun propriétaire";
  const txs = (await loadTransactions(start, end)).sort((a, b) => a.date.getTime() - b.date.getTime());
  const spend = -txs.filter(isSpend).reduce((s, t) => s + t.eur, 0);
  const income = txs.filter(isIncome).reduce((s, t) => s + t.eur, 0);
  const byCat = new Map<string, number>();
  for (const t of txs.filter(isSpend)) byCat.set(t.category, (byCat.get(t.category) || 0) - t.eur);
  const cats = [...byCat].sort((a, b) => b[1] - a[1]);

  let advice = "";
  if (await getConfig("ANTHROPIC_API_KEY")) {
    try {
      advice = await comptableChat([{ role: "user", content: `Fais le compte rendu de ma semaine du ${start.toLocaleDateString("fr-FR")} au ${new Date(end.getTime() - 864e5).toLocaleDateString("fr-FR")} : ce qui ressort, les dépenses évitables, les abonnements à surveiller, et 3 conseils pour la semaine prochaine. 12 lignes maximum.` }]);
    } catch { advice = ""; }
  }
  const days = new Map<string, Tx[]>();
  for (const t of txs) { const k = t.date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }); days.set(k, [...(days.get(k) || []), t]); }
  const esc = (s: string) => s.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]!);
  const body = `
    <p><b>Entrées :</b> ${eur(income)} &nbsp;·&nbsp; <b>Sorties :</b> ${eur(spend)} &nbsp;·&nbsp; <b>Solde de la semaine :</b> ${eur(income - spend)}</p>
    ${cats.length ? `<p style="margin:14px 0 6px"><b>Dépenses par catégorie</b></p>${cats.map(([c, v]) => `<div style="display:flex;justify-content:space-between;padding:3px 0"><span><span style="display:inline-block;width:9px;height:9px;border-radius:9px;background:${catColor(c)};margin-right:6px"></span>${esc(c)}</span><b>${eur(v)}</b></div>`).join("")}` : ""}
    ${advice ? `<div style="margin:16px 0;padding:12px 14px;border-radius:10px;background:#f2f7f4;border:1px solid #d7e8de"><b>L'avis de ton comptable IA</b><div style="white-space:pre-line;margin-top:6px">${esc(advice).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")}</div></div>` : ""}
    <p style="margin:16px 0 6px"><b>Toutes les opérations, jour par jour</b></p>
    ${txs.length ? [...days].map(([d, list]) => `<p style="margin:12px 0 4px;text-transform:capitalize;color:#52525b"><b>${d}</b></p>${list.map((t) => `<div style="display:flex;justify-content:space-between;gap:12px;padding:3px 0;border-bottom:1px solid #f1f1f1"><span>${esc(t.label).slice(0, 70)} <span style="color:${catColor(t.category)};font-size:12px">· ${esc(t.category)}</span></span><b style="color:${t.eur < 0 ? "#c8431f" : "#2f7a52"};white-space:nowrap">${t.eur < 0 ? "" : "+"}${eur(t.eur, 2)}</b></div>`).join("")}`).join("") : "<p>Aucune opération cette semaine.</p>"}`;
  const r = await sendEmail(owner.email, `Ton compte rendu bancaire de la semaine — ${eur(spend)} dépensés`, emailLayout("Compte rendu de la semaine", body, { label: "Ouvrir ma banque", url: `${appUrl()}/finance/banque` }));
  if (!r.ok) throw new Error(r.error);
  await setConfig("WEEKLY_REPORT_SENT", weekKey);
  return `compte rendu envoyé (${txs.length} opérations)`;
}
