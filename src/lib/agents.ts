import { db } from "./db";
import { BRIEF, DAY_MIX, KINDS, numOf, dayOf, numbered, sheet, type Kind } from "@/lib/content-plan";
import { shownAccounts } from "./integrations/social";
import { ask, parseJson, aiError } from "./ai";
import { getConfig } from "./config";
import { EXPENSE_CATEGORIES, eur, daysAgo, dateFr, LEAD_STATUS_LABEL, pct } from "./utils";

/** Trace chaque exécution d'agent (visible dans Réglages → Agents). */
export async function runAgent<T>(job: string, fn: () => Promise<T>): Promise<T> {
  const run = await db.agentRun.create({ data: { job } });
  try {
    const r = await fn();
    await db.agentRun.update({ where: { id: run.id }, data: { status: "OK", finishedAt: new Date(), message: typeof r === "string" ? r : JSON.stringify(r).slice(0, 2000) } });
    return r;
  } catch (e) {
    const m = aiError(e);
    await db.agentRun.update({ where: { id: run.id }, data: { status: "ERROR", finishedAt: new Date(), message: m.slice(0, 2000) } });
    throw new Error(m);
  }
}

async function knowledge(folders?: string[], max = 40000) {
  const docs = await db.knowledgeDoc.findMany({ where: folders ? { folder: { in: folders } } : {}, orderBy: { updatedAt: "desc" } });
  let out = "";
  for (const d of docs) {
    const chunk = `\n### [${d.folder}] ${d.title}\n${d.content}\n`;
    if (out.length + chunk.length > max) break;
    out += chunk;
  }
  return out || "(base de connaissances vide)";
}

// ───────── Finance : catégorisation ─────────
export async function categorizeTransactions() {
  const rules = await db.categoryRule.findMany();
  const todo = await db.transaction.findMany({ where: { category: null }, take: 300, orderBy: { date: "desc" } });
  let n = 0;
  const left = [];
  for (const t of todo) {
    const r = rules.find((r) => `${t.label} ${t.counterparty || ""}`.toLowerCase().includes(r.contains.toLowerCase()));
    if (r) { await db.transaction.update({ where: { id: t.id }, data: { category: r.category, categorizedBy: "RULE" } }); n++; }
    else left.push(t);
  }
  if (!left.length) return n;
  const company = (await db.setting.findUnique({ where: { key: "COMPANY_NAME" } }))?.value || "";
  for (let i = 0; i < left.length; i += 60) {
    const batch = left.slice(i, i + 60);
    const txt = await ask(
      `Catégorise ces opérations bancaires d'un entrepreneur (activité de services/coaching${company ? ` : ${company}` : ""}) : il y a des dépenses pro ET des dépenses perso.
Catégories autorisées : ${EXPENSE_CATEGORIES.join(" | ")}.
Règles :
- montant positif venant d'un client/Stripe = "Revenus clients" ; virement entre comptes propres (Mercury, Airwallex, Qonto…) = "Transfert interne" ;
- Meta/Facebook/Google Ads/TikTok Ads = "Publicité" ; outils pro (Notion, Calendly, Slack, Google Workspace, Canva, OpenAI, Anthropic, Vercel, Zapier…) = "Logiciels & abonnements" ;
- URSSAF/DGFIP/impôts = "Impôts & charges sociales" ; frais de tenue de compte, change, commissions bancaires = "Frais bancaires" ;
- Netflix, Spotify, Disney+, Apple, Amazon Prime, salle de sport en abonnement, téléphone = "Abonnements perso" ;
- restaurants, cafés, fast-food, Uber Eats, Deliveroo, Just Eat = "Restaurants & livraison" ;
- Carrefour, Lidl, Auchan, Leclerc, Monoprix, Franprix, Intermarché, épiceries, supérettes = "Supermarché & courses" ;
- Amazon (hors Prime), Zara, vêtements, high-tech grand public, cadeaux, shopping = "Achats perso" ;
- Uber, Bolt, taxis, SNCF, avions, hôtels, Airbnb, essence, péage, parking = "Transport & voyages" ;
- loyer, électricité, eau, internet = "Logement & factures" ; pharmacie, médecin, sport ponctuel = "Santé & sport".
Réponds UNIQUEMENT en JSON : {"items":[{"id":"…","category":"…"}]}

${batch.map((t) => `${t.id} | ${t.date.toISOString().slice(0, 10)} | ${t.amount} € | ${t.label} | ${t.counterparty || ""}`).join("\n")}`,
      { effort: "low", maxTokens: 8000 },
    );
    const { items } = parseJson<{ items: { id: string; category: string }[] }>(txt);
    for (const it of items) {
      if (!EXPENSE_CATEGORIES.includes(it.category)) continue;
      await db.transaction.updateMany({ where: { id: it.id, category: null }, data: { category: it.category, categorizedBy: "AI" } });
      n++;
    }
  }
  return n;
}

// ───────── Marketing : veille concurrentielle ─────────
export async function runCompetitorWatch() {
  const comps = await db.competitor.findMany();
  if (!comps.length) return "Aucun concurrent à surveiller";
  const niche = (await db.setting.findUnique({ where: { key: "BUSINESS_NICHE" } }))?.value || "";
  let total = 0;
  for (const c of comps) {
    const handles = [c.website && `site: ${c.website}`, c.instagram && `Instagram: ${c.instagram}`, c.linkedin && `LinkedIn: ${c.linkedin}`, c.youtube && `YouTube: ${c.youtube}`, c.tiktok && `TikTok: ${c.tiktok}`].filter(Boolean).join(", ");
    const txt = await ask(
      `Tu es un analyste de veille concurrentielle${niche ? ` dans la niche : ${niche}` : ""}. Nous sommes le ${dateFr(new Date())}.
Concurrent : ${c.name} (${handles}). ${c.notes ? `Notes : ${c.notes}` : ""}
Utilise la recherche web pour trouver ce que ce concurrent a publié ou lancé ces 7 à 14 derniers jours : contenus qui performent (vidéos YouTube, reels, posts Instagram), nouvelles offres, prix, lancements, partenariats, actualités.
Pour chaque élément, propose un angle de contenu réplicable pour nous.
Réponds UNIQUEMENT en JSON :
{"report":"synthèse en 5 lignes max","items":[{"kind":"POST|NEWS|OFFER|TREND","platform":"…","title":"…","summary":"…","url":"…","angle":"…","score":1-10}]}`,
      { webSearch: true, effort: "medium", maxTokens: 12000 },
    );
    try {
      const r = parseJson<{ report: string; items: { kind: string; platform?: string; title: string; summary: string; url?: string; angle?: string; score?: number }[] }>(txt);
      const known = new Set((await db.competitorInsight.findMany({ where: { competitorId: c.id }, select: { url: true, title: true } })).map((x) => x.url || x.title));
      for (const it of r.items || []) {
        if (known.has(it.url || it.title)) continue;
        await db.competitorInsight.create({ data: { competitorId: c.id, kind: it.kind || "POST", platform: it.platform, title: it.title, summary: it.summary, url: it.url, angle: it.angle, score: Math.round(it.score || 0) } });
        total++;
      }
      await db.competitor.update({ where: { id: c.id }, data: { lastReport: r.report, lastCheckedAt: new Date() } });
    } catch {
      await db.competitor.update({ where: { id: c.id }, data: { lastReport: txt.slice(0, 3000), lastCheckedAt: new Date() } });
    }
  }
  return `${total} nouveaux éléments de veille`;
}

/** Propose la journée de contenus suivante : numérotée à la suite, sur un thème, dans le cadre du plan de tournage.
 *  En mode automatique (tâche quotidienne), ne propose rien tant qu'il reste au moins deux jours de contenus à tourner. */
export async function generateContentIdeas(count = 7, auto = false) {
  count = Math.min(10, Math.max(5, count));
  const all = await db.contentIdea.findMany({ select: { title: true, body: true, status: true } });
  const seq = all.filter((i) => numOf(i.title) > 0).sort((a, b) => numOf(a.title) - numOf(b.title));
  const waiting = seq.filter((i) => i.status === "IDEA" || i.status === "DRAFT").length;
  if (auto && waiting >= 14) return `Rien de nouveau : ${waiting} contenus numérotés attendent encore d'être tournés`;
  const last = seq.length ? numOf(seq[seq.length - 1].title) : 0;
  const day = Math.max(0, ...seq.map((i) => dayOf(i.body))) + 1;
  const mix = Array.from({ length: count }, (_, k) => DAY_MIX[(day - 1) % 3][k % 7]);
  const posts = await db.post.findMany({ where: { publishedAt: { gte: daysAgo(90) }, account: await shownAccounts() }, include: { account: true }, orderBy: { views: "desc" }, take: 15 });
  const kb = await knowledge(["Contenu", "Offres"], 15000);
  const txt = await ask(
    `Tu es le stratège contenu de Tenacity Circle. Propose la journée ${day} : ${count} contenus à tourner, dans l'ordre de sortie.
CADRE À RESPECTER (prioritaire sur tout le reste) :
${BRIEF}
LA SUITE DÉJÀ ÉCRITE, dans l'ordre (ne refais aucun de ces contenus ; continue l'histoire à partir du dernier) :
${seq.slice(-60).map((e) => `- ${e.title}`).join("\n") || "(aucun : c'est la toute première journée, celle du retour après la pause)"}
NOS MEILLEURS CONTENUS (90 j), pour voir ce qui prend :
${posts.map((p) => `- [${p.account.platform}] ${p.views} vues, ${p.likes} likes, ${p.comments} com. : ${(p.caption || "").slice(0, 200)}`).join("\n") || "(aucun)"}
BASE DE CONNAISSANCES :
${kb}
Choisis UN thème pour la journée (quelques mots). Types des contenus, dans cet ordre : ${mix.join(", ")}.
Pour chaque contenu : le type, la première phrase, la structure de hook utilisée (curiosité, erreur fréquente ou bénéfice concret, puis le modèle), la croyance installée, la cible (Salarié, Entrepreneur ou Étudiant), le format, ce qu'il faut montrer, le script prêt à lire (30 à 60 secondes, une phrase par ligne, il commence par la première phrase), la fin, et 3 déclinaisons.
Les premières phrases sont toutes différentes, dans leur forme aussi. Les trois croyances et les trois cibles apparaissent dans la journée. Les formats changent.
Si un fait manque (chiffre, résultat d'élève, prix, émotion ou détail de la vie de Teddy), écris-le entre crochets au lieu de l'inventer.
Réponds UNIQUEMENT en JSON : {"theme":"…","ideas":[{"type":"ATTENTION","hook":"…","structure":"…","belief":"Le mécanisme|Teddy|Lui-même","target":"Salarié","format":"…","show":"…","script":"…","end":"…","variants":["…","…","…"]}]}`,
    { effort: "medium", maxTokens: 14000 },
  );
  const { theme, ideas } = parseJson<{ theme: string; ideas: { type: string; hook: string; structure: string; belief: string; target: string; format: string; show: string; script: string; end?: string; variants?: string[] }[] }>(txt);
  let n = last;
  for (const [k, i] of ideas.slice(0, count).entries()) {
    const kind = KINDS.includes(i.type as Kind) ? (i.type as Kind) : mix[k];
    const [a = "Même script, autre première phrase", b = "Même idée, autre format", c = "Même idée, autre cible"] = i.variants || [];
    await db.contentIdea.create({
      data: { title: numbered(++n, kind, i.hook), body: sheet(day, theme || "Suite", { k: kind, t: i.hook, h: i.structure, c: i.belief, p: i.target, f: i.format, m: i.show, s: i.script, end: i.end, d: [a, b, c] }), platforms: [], status: "IDEA", source: "ia" },
    });
  }
  return `Jour ${day} : ${n - last} contenus proposés (#${last + 1} à #${n})`;
}

// ───────── Prospection : aide à la réponse ─────────
export async function suggestReplies(leadId: string) {
  const lead = await db.lead.findUniqueOrThrow({ where: { id: leadId }, include: { messages: { orderBy: { sentAt: "asc" }, take: 60 } } });
  const kb = await knowledge(["Setting", "Prospection", "Offres"], 20000);
  const txt = await ask(
    `Tu es un setter expert. Aide-moi à répondre à ce prospect (${lead.channel}). Ton naturel, court, humain, pas de pavé, tutoiement si le prospect tutoie. Objectif : qualifier puis proposer un appel quand c'est pertinent.
NOTRE PLAYBOOK :
${kb}
PROSPECT : ${lead.name} — statut ${LEAD_STATUS_LABEL[lead.status]} — notes : ${lead.notes || "—"}
CONVERSATION :
${lead.messages.map((m) => `${m.direction === "IN" ? lead.name : "Moi"} : ${m.text}`).join("\n") || "(aucun message — rédige une accroche d'ouverture)"}
Propose 3 réponses différentes (directe, curieuse/qualification, proposition d'appel).
Réponds UNIQUEMENT en JSON : {"analysis":"1 phrase sur où en est le prospect","replies":["…","…","…"]}`,
    { effort: "low", maxTokens: 4000 },
  );
  return parseJson<{ analysis: string; replies: string[] }>(txt);
}

// ───────── Sales : analyse d'appel ─────────
export async function analyzeCall(callId: string) {
  const call = await db.call.findUniqueOrThrow({ where: { id: callId }, include: { lead: true, client: true, appointment: true } });
  if (!call.transcript && !call.summary) return "Pas de transcript";
  const isSales = !!call.appointmentId || (!!call.leadId && !call.clientId);
  const kb = await knowledge(isSales ? ["Closing", "Offres"] : ["Delivery", "Offres"], 20000);
  const txt = await ask(
    `Analyse cet appel ${isSales ? "de vente (closing)" : "de suivi client (delivery)"}.
NOTRE MÉTHODE :
${kb}
APPEL : ${call.title} — ${dateFr(call.startedAt)} — ${Math.round(call.durationMin)} min
${call.summary ? `RÉSUMÉ :\n${call.summary}\n` : ""}TRANSCRIPT :
${(call.transcript || "").slice(0, 120000)}

Rends une analyse en markdown avec : **Score /10**, **Ce qui a bien marché**, **Ce qui n'allait pas**, **Objections rencontrées**, **Prochaines étapes**, **À améliorer pour les prochains appels**${isSales ? ", **Probabilité de signature**" : ", **Satisfaction perçue du client et opportunités (upsell/renouvellement)**"}.
Termine par une ligne exacte : SCORE=<entier 0-10> ; OBJECTION=<objection principale en 5 mots ou AUCUNE>`,
    { effort: "medium" },
  );
  const score = Number(txt.match(/SCORE=(\d+)/)?.[1] ?? NaN);
  const objection = txt.match(/OBJECTION=([^\n]+)/)?.[1]?.trim();
  await db.call.update({ where: { id: callId }, data: { aiAnalysis: txt.replace(/\n?SCORE=.*$/s, "").trim(), aiScore: isNaN(score) ? null : score } });
  if (call.appointmentId && objection && objection.toUpperCase() !== "AUCUNE" && !call.appointment?.objection) {
    await db.appointment.update({ where: { id: call.appointmentId }, data: { objection } });
  }
  return "ok";
}

// ───────── Instantané business pour l'assistant ─────────
export async function businessSnapshot() {
  const from = daysAgo(30);
  const [leads, appts, deals, payments, clients, tx, posts] = await Promise.all([
    db.lead.findMany({ where: { createdAt: { gte: from } }, select: { status: true, channel: true } }),
    db.appointment.findMany({ where: { startAt: { gte: from } }, select: { status: true, outcome: true, objection: true } }),
    db.deal.findMany({ where: { signedAt: { gte: from } }, include: { offer: true } }),
    db.payment.findMany({ where: { paidAt: { gte: from }, status: "succeeded" } }),
    db.client.findMany({ where: { status: { in: ["ONBOARDING", "ACTIVE"] } }, include: { offer: true } }),
    db.transaction.findMany({ where: { date: { gte: from } } }),
    db.post.findMany({ where: { publishedAt: { gte: from }, account: await shownAccounts() }, include: { account: true }, orderBy: { views: "desc" }, take: 5 }),
  ]);
  const showed = appts.filter((a) => a.status === "SHOWED").length;
  const won = appts.filter((a) => a.outcome === "WON").length;
  const cash = payments.reduce((s, p) => s + p.amount, 0);
  const expenses = tx.filter((t) => t.amount < 0 && t.category !== "Transfert interne").reduce((s, t) => s - t.amount, 0);
  const byCat = new Map<string, number>();
  tx.filter((t) => t.amount < 0).forEach((t) => byCat.set(t.category || "Non catégorisé", (byCat.get(t.category || "Non catégorisé") || 0) - t.amount));
  return `## Instantané des 30 derniers jours (au ${dateFr(new Date())})
- Leads : ${leads.length} (${[...new Set(leads.map((l) => l.channel))].map((c) => `${c}: ${leads.filter((l) => l.channel === c).length}`).join(", ")})
- RDV : ${appts.length} planifiés, ${showed} tenus (${pct(showed, appts.length)} %), ${won} signés (closing ${pct(won, showed)} %)
- Objections : ${appts.filter((a) => a.objection).map((a) => a.objection).join(" ; ") || "—"}
- Ventes : ${deals.length} pour ${eur(deals.reduce((s, d) => s + d.amountContracted, 0))} contractés
- Cash encaissé : ${eur(cash)} — Dépenses : ${eur(expenses)} — Résultat : ${eur(cash - expenses)}
- Dépenses par catégorie : ${[...byCat].map(([k, v]) => `${k} ${eur(v)}`).join(", ") || "—"}
- Clients actifs : ${clients.length} (${clients.map((c) => `${c.name} / ${c.offer?.name || "—"}`).join(", ")})
- Top contenus : ${posts.map((p) => `[${p.account.platform}] ${p.views} vues « ${(p.caption || "").slice(0, 60)} »`).join(" ; ") || "—"}`;
}

// ───────── Automatisations sans IA ─────────
/** Leads contactés sans réponse depuis N jours → passent "À relancer". */
export async function scheduleFollowUps() {
  const delay = Number((await db.setting.findUnique({ where: { key: "FOLLOWUP_DAYS" } }))?.value || 3);
  const due = await db.lead.updateMany({
    where: { status: "CONTACTED", repliedAt: null, lastMessageAt: { lt: daysAgo(delay) }, followUpCount: { lt: 4 } },
    data: { status: "FOLLOW_UP", nextFollowUpAt: new Date() },
  });
  const due2 = await db.lead.updateMany({ where: { status: { in: ["CONTACTED", "CONVERSATION", "REPLIED"] }, nextFollowUpAt: { lte: new Date() } }, data: { status: "FOLLOW_UP" } });
  const lost = await db.lead.updateMany({ where: { status: "FOLLOW_UP", followUpCount: { gte: 4 }, lastMessageAt: { lt: daysAgo(delay * 2) } }, data: { status: "LOST", lostReason: "Aucune réponse après 4 relances" } });
  // Avec Fathom connecté : un RDV passé de +24h sans enregistrement = no-show probable
  let noShow = 0;
  if (await getConfig("FATHOM_API_KEY") || await getConfig("FATHOM_WEBHOOK_SECRET")) {
    noShow = (await db.appointment.updateMany({ where: { status: "SCHEDULED", startAt: { lt: new Date(Date.now() - 24 * 36e5) }, calls: { none: {} } }, data: { status: "NO_SHOW" } })).count;
  }
  return `${due.count + due2.count} leads à relancer, ${lost.count} perdus, ${noShow} no-show détectés`;
}
