import { getConfig, setConfig } from "./config";
import { db } from "./db";

export type Check = { key: string; label: string; ok: boolean; detail: string; fix?: string };

const T = 12_000;
async function get(url: string, headers: Record<string, string> = {}) {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(T) });
  let body: unknown = null;
  try { body = await r.json(); } catch { /* corps non JSON */ }
  return { ok: r.ok, status: r.status, body: body as Record<string, unknown> | null };
}
const errOf = (b: Record<string, unknown> | null) => {
  const e = (b?.error ?? b?.message ?? b) as unknown;
  if (typeof e === "string") return e;
  if (e && typeof e === "object") return String((e as { message?: string }).message || JSON.stringify(e)).slice(0, 220);
  return "réponse inattendue";
};
const WEBMAIL = /@(gmail|googlemail|hotmail|outlook|live|yahoo|icloud|me|aol|proton|protonmail|orange|free|sfr|laposte)\./i;

/** Teste chaque intégration configurée contre son vrai service et explique quoi corriger. */
export async function runHealthChecks(): Promise<Check[]> {
  const c = async (k: string) => (await getConfig(k)) || "";
  const out: Check[] = [];
  const add = (x: Check) => out.push(x);
  const safe = async (key: string, label: string, fn: () => Promise<Omit<Check, "key" | "label">>) => {
    try { add({ key, label, ...(await fn()) }); }
    catch (e) { add({ key, label, ok: false, detail: `Service injoignable : ${(e as Error).message}` }); }
  };

  const anthropic = await c("ANTHROPIC_API_KEY");
  if (anthropic) await safe("ANTHROPIC_API_KEY", "Claude (Ona, IA, veille)", async () => {
    if (!anthropic.startsWith("sk-ant-")) return { ok: false, detail: "Ce n'est pas une clé API Anthropic (elle doit commencer par sk-ant-).", fix: "console.anthropic.com → API Keys → Create Key, puis colle la clé complète." };
    const r = await get("https://api.anthropic.com/v1/models?limit=1", { "x-api-key": anthropic, "anthropic-version": "2023-06-01" });
    return r.ok ? { ok: true, detail: "Clé valide." } : { ok: false, detail: `Refusée par Anthropic (${r.status}) : ${errOf(r.body)}`, fix: r.status === 401 ? "Clé révoquée ou mal copiée : recrée-la." : "Vérifie le crédit et la facturation du compte Anthropic." };
  });

  const stripe = await c("STRIPE_SECRET_KEY");
  if (stripe) await safe("STRIPE_SECRET_KEY", "Stripe (paiements, liens de paiement)", async () => {
    const r = await get("https://api.stripe.com/v1/balance", { Authorization: `Bearer ${stripe}` });
    if (!r.ok && !/^(sk|rk)_(live|test)_/.test(stripe)) return { ok: false, detail: `Stripe refuse cette clé (${r.status}) : ce n'est pas une clé secrète.`, fix: "dashboard.stripe.com → Développeurs → Clés API → « Clé secrète » (sk_live_…) → Afficher → copier. Une clé restreinte (rk_live_…) marche aussi si elle a les droits Paiements, Produits, Prix et Liens de paiement." };
    return r.ok ? { ok: true, detail: stripe.includes("_test_") ? "Clé valide (mode TEST : aucun vrai paiement)." : "Clé valide (mode live)." } : { ok: false, detail: `Refusée par Stripe (${r.status}) : ${errOf(r.body)}` };
  });

  const resend = await c("RESEND_API_KEY");
  if (resend) await safe("RESEND_API_KEY", "Emails (invitations, alertes)", async () => {
    const from = (await c("EMAIL_FROM")) || "";
    const r = await get("https://api.resend.com/domains", { Authorization: `Bearer ${resend}` });
    // clé « envoi seulement » : valide, mais elle ne peut pas lister les domaines
    if (!r.ok && /restricted to only send/i.test(errOf(r.body))) {
      if (!from || WEBMAIL.test(from)) return { ok: false, detail: "Clé d'envoi valide, mais l'expéditeur est une adresse Gmail/Hotmail : Resend n'enverra qu'à ta propre adresse.", fix: "resend.com → Domains → Add domain (ton nom de domaine), puis mets EMAIL_FROM = Tenacity <contact@tondomaine.com>." };
      return { ok: true, detail: `Clé d'envoi valide · expéditeur ${from} (vérifie que ce domaine est validé dans Resend → Domains).` };
    }
    if (!r.ok) return { ok: false, detail: `Clé Resend refusée (${r.status}) : ${errOf(r.body)}` };
    const domains = ((r.body?.data as { name: string; status: string }[]) || []);
    const verified = domains.filter((d) => d.status === "verified").map((d) => d.name);
    const fromDomain = from.match(/@([^>\s]+)/)?.[1]?.toLowerCase() || "";
    if (!from) return { ok: false, detail: "Aucun expéditeur (EMAIL_FROM).", fix: verified.length ? `Mets par exemple : Tenacity <contact@${verified[0]}>` : "Vérifie d'abord ton domaine dans Resend." };
    if (WEBMAIL.test(from)) return { ok: false, detail: `L'expéditeur est une adresse Gmail/Hotmail : Resend refuse d'envoyer avec, donc tes invitations ne partent pas.`, fix: verified.length ? `Remplace EMAIL_FROM par une adresse de ton domaine vérifié, ex : Tenacity <contact@${verified[0]}>` : "resend.com → Domains → Add domain (ton nom de domaine), ajoute les enregistrements DNS affichés, puis mets EMAIL_FROM = Tenacity <contact@tondomaine.com>." };
    if (!verified.includes(fromDomain)) return { ok: false, detail: `Le domaine ${fromDomain} n'est pas vérifié dans Resend.`, fix: "resend.com → Domains → vérifie ce domaine (enregistrements DNS)." };
    return { ok: true, detail: `Envoi depuis ${from} (domaine vérifié).` };
  });

  const cal = await c("CALENDLY_TOKEN");
  if (cal) await safe("CALENDLY_TOKEN", "Calendly", async () => {
    const r = await get("https://api.calendly.com/users/me", { Authorization: `Bearer ${cal}` });
    return r.ok ? { ok: true, detail: `Connecté : ${(r.body?.resource as { name?: string })?.name || "compte"}` } : { ok: false, detail: `Refusé (${r.status}) : ${errOf(r.body)}` };
  });

  const fathom = await c("FATHOM_API_KEY");
  if (fathom) await safe("FATHOM_API_KEY", "Fathom (appels)", async () => {
    const r = await get("https://api.fathom.ai/external/v1/meetings?limit=1", { "X-Api-Key": fathom });
    return r.ok ? { ok: true, detail: "Clé valide." } : { ok: false, detail: `Refusée (${r.status}) : ${errOf(r.body)}` };
  });

  const ig = await c("INSTAGRAM_BUSINESS_ID"), metaTok = await c("META_ACCESS_TOKEN");
  if (metaTok) await safe("META_ACCESS_TOKEN", "Instagram (stats & publication)", async () => {
    if (!ig) return { ok: false, detail: "Token présent mais ID du compte Instagram Business manquant." };
    const ids = [...new Set([ig, ...(await c("INSTAGRAM_STATS_IDS")).split(/[\s,;]+/)].map((x) => x.trim()).filter(Boolean))];
    const parts: string[] = []; let ok = true;
    for (const id of ids) {
      const r = await get(`https://graph.facebook.com/v21.0/${id}?fields=username,followers_count&access_token=${encodeURIComponent(metaTok)}`);
      if (r.ok) parts.push(`@${r.body?.username} · ${r.body?.followers_count ?? "?"} abonnés`);
      else { ok = false; parts.push(`compte …${id.slice(-4)} refusé par Meta : ${errOf(r.body)}`); }
    }
    return ok ? { ok, detail: parts.join(" | ") } : { ok, detail: parts.join(" | "), fix: "Token expiré ? Génère un token longue durée (ou un utilisateur système) avec instagram_basic et instagram_manage_insights." };
  });

  const dmTok = await c("INSTAGRAM_DM_TOKEN");
  const dmId0 = await c("INSTAGRAM_DM_ID");
  if (!dmTok && dmId0) add({ key: "INSTAGRAM_DM_TOKEN", label: "Messages Instagram (direct Meta)", ok: false, detail: "Compte choisi, mais le jeton des messages manque : aucun message n'arrive encore.", fix: "Colle le jeton et la clé secrète dans « Messages Instagram (en direct avec Meta, gratuit) » ci-dessous." });
  const dmId = ((await c("INSTAGRAM_DM_ID")) || ig).trim();
  if (dmTok) await safe("INSTAGRAM_DM_TOKEN", "Messages Instagram (direct Meta)", async () => {
    if (!dmId) return { ok: false, detail: "Jeton présent mais ID du compte Instagram Business manquant." };
    if (!(await c("META_APP_SECRET"))) return { ok: false, detail: "Clé secrète de l'app Meta manquante : les messages reçus sont refusés.", fix: "developers.facebook.com → ton app → Paramètres de l'app → Général → Clé secrète." };
    const h = { Authorization: `Bearer ${dmTok}` };
    const r = await get(`https://graph.facebook.com/v25.0/${dmId}?fields=username`, h);
    if (!r.ok) return { ok: false, detail: `Refusé par Meta : ${errOf(r.body)}`, fix: "Génère un nouveau jeton dans ton app Meta (Instagram → étape 2)." };
    const sub = await get(`https://graph.facebook.com/v25.0/${dmId}/subscribed_apps`, h);
    if (!((sub.body?.data as unknown[]) || []).length) return { ok: false, detail: "Jeton valide, réception pas encore activée.", fix: "Prospection → Messagerie → « Activer la réception des messages »." };
    const { webhookReady, seenByMeta } = await import("./integrations/instagram");
    if (!(await webhookReady())) return { ok: false, detail: "Jeton valide, mais Meta ne sait pas encore où envoyer les messages.", fix: "Prospection → Messagerie → « Activer la réception des messages »." };
    const last = await c("INSTAGRAM_DM_LAST");
    return { ok: true, detail: `@${r.body?.username} · ${last ? `dernier message reçu le ${new Date(last).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}` : "réception activée, aucun message reçu pour l'instant"}. ${await seenByMeta()}` };
  });

  const adsTok = (await c("META_ADS_TOKEN")) || metaTok, adsAcc = await c("META_ADS_ACCOUNT_ID");
  if (adsTok && adsAcc) await safe("META_ADS_ACCOUNT_ID", "Ads Manager", async () => {
    const ids = adsAcc.split(/[\s,;]+/).filter(Boolean).map((x) => (x.startsWith("act_") ? x : `act_${x}`));
    const parts: string[] = []; let ok = true;
    for (const id of ids) {
      const r = await get(`https://graph.facebook.com/v21.0/${id}?fields=name,account_status,currency&access_token=${encodeURIComponent(adsTok)}`);
      if (!r.ok) { ok = false; parts.push(`${id} : ${errOf(r.body)}`); continue; }
      const ins = await get(`https://graph.facebook.com/v21.0/${id}/insights?date_preset=last_90d&fields=spend&access_token=${encodeURIComponent(adsTok)}`);
      const spend = Number(((ins.body?.data as { spend?: string }[]) || [])[0]?.spend || 0);
      parts.push(`${r.body?.name} : ${spend.toFixed(0)} ${r.body?.currency || "€"} dépensés sur 90 j`);
      if (!spend) ok = false;
    }
    return ok ? { ok: true, detail: parts.join(" · ") } : { ok: false, detail: parts.join(" · "), fix: "Ce compte n'a aucune dépense : choisis le bon compte publicitaire dans Marketing → Ads → Comptes connectés." };
  });

  const yt = await c("YOUTUBE_API_KEY"), ytCh = await c("YOUTUBE_CHANNEL_ID");
  if ((await c("YOUTUBE_REFRESH_TOKEN")) || (await c("GOOGLE_CLIENT_ID"))) await safe("YOUTUBE_REFRESH_TOKEN", "YouTube (rétention)", async () => {
    const fix = "Réglages → Intégrations → « Connecter ma chaîne YouTube ».";
    if (!(await c("YOUTUBE_REFRESH_TOKEN"))) return { ok: false, detail: "Chaîne YouTube pas encore connectée.", fix };
    const { youtubeToken } = await import("./integrations/youtube");
    const r = await get("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { Authorization: `Bearer ${await youtubeToken()}` });
    const item = ((r.body?.items as { snippet?: { title?: string } }[]) || [])[0];
    return r.ok && item ? { ok: true, detail: `Chaîne : ${item.snippet?.title}` } : { ok: false, detail: r.ok ? "Aucune chaîne sur ce compte Google." : `Refusé : ${errOf(r.body)}`, fix };
  });
  else if (yt) await safe("YOUTUBE_API_KEY", "YouTube", async () => {
    const r = await get(`https://www.googleapis.com/youtube/v3/channels?part=snippet&id=${ytCh}&key=${yt}`);
    const item = ((r.body?.items as { snippet?: { title?: string } }[]) || [])[0];
    return r.ok && item ? { ok: true, detail: `Chaîne : ${item.snippet?.title}` } : { ok: false, detail: r.ok ? "ID de chaîne introuvable (doit commencer par UC…)." : `Refusé : ${errOf(r.body)}` };
  });

  const tt = await c("TIKTOK_ACCESS_TOKEN");
  if (tt || (await c("TIKTOK_CLIENT_KEY"))) await safe("TIKTOK_ACCESS_TOKEN", "TikTok (statistiques)", async () => {
    const fix = "Réglages → Intégrations → TikTok → « Connecter mon compte TikTok ».";
    if (!(await c("TIKTOK_REFRESH_TOKEN"))) return { ok: false, detail: "Compte TikTok pas encore connecté.", fix };
    const { tiktokToken } = await import("./integrations/tiktok");
    const r = await get("https://open.tiktokapis.com/v2/user/info/?fields=display_name,follower_count", { Authorization: `Bearer ${await tiktokToken()}` });
    const err = (r.body?.error as { code?: string; message?: string }) || {};
    const u = (r.body?.data as { user?: { display_name?: string; follower_count?: number } })?.user;
    return r.ok && (!err.code || err.code === "ok") ? { ok: true, detail: `${u?.display_name || "Compte"} · ${u?.follower_count ?? "?"} abonnés` } : { ok: false, detail: `Refusé : ${err.message || errOf(r.body)}`, fix };
  });

  const uniKey = await c("UNIPILE_API_KEY"), dsn = (await c("UNIPILE_DSN")).replace(/^https?:\/\//, "").replace(/\/$/, "");
  if (uniKey && !dmTok && !dmId0) await safe("UNIPILE_API_KEY", "Messagerie (Instagram, Facebook)", async () => {
    if (!dsn) return { ok: false, detail: "DSN Unipile manquant." };
    const r = await get(`https://${dsn}/api/v1/accounts`, { "X-API-KEY": uniKey });
    if (!r.ok) return { ok: false, detail: `Refusé par Unipile (${r.status}) : ${errOf(r.body)}` };
    const accs = ((r.body?.items as { type?: string; name?: string; sources?: { status?: string }[] }[]) || []);
    if (!accs.length) return { ok: false, detail: "Clé valide mais aucun compte (Instagram, Facebook…) n'est connecté dans Unipile.", fix: "dashboard.unipile.com → Accounts → Connect account → Instagram / Messenger." };
    const used = accs.filter((a) => !/LINKEDIN/i.test(a.type || ""));
    if (!used.length) return { ok: false, detail: "Aucun compte Instagram ou Facebook n'est connecté dans Unipile.", fix: "dashboard.unipile.com → Accounts → Connect account → Instagram / Messenger." };
    return { ok: true, detail: `Comptes : ${used.map((a) => `${a.type}${a.name ? ` (${a.name})` : ""}${a.sources?.some((s) => s.status && s.status !== "OK") ? " ⚠ à reconnecter" : ""}`).join(", ")}` };
  });

  const mercury = await c("MERCURY_API_TOKEN");
  if (mercury) await safe("MERCURY_API_TOKEN", "Banque Mercury", async () => {
    const r = await get("https://api.mercury.com/api/v1/accounts", { Authorization: `Bearer ${mercury.trim()}` });
    if (!r.ok) return { ok: false, detail: `Refusé par Mercury (${r.status}) : ${errOf(r.body)}`, fix: "app.mercury.com → Settings → API Tokens → nouveau jeton « Read Only », colle-le en entier (secret-token:…)." };
    const accs = ((r.body?.accounts as { name?: string; nickname?: string; currentBalance?: number }[]) || []);
    return { ok: true, detail: `${accs.length} compte(s) : ${accs.map((a) => `${a.nickname || a.name} (${Math.round(a.currentBalance || 0)} $)`).join(", ")}` };
  });

  const awxId = await c("AIRWALLEX_CLIENT_ID"), awxKey = await c("AIRWALLEX_API_KEY");
  if (awxKey) await safe("AIRWALLEX_API_KEY", "Banque Airwallex", async () => {
    if (!awxId) return { ok: false, detail: "Clé présente mais Client ID manquant." };
    const r = await fetch("https://api.airwallex.com/api/v1/authentication/login", { method: "POST", headers: { "x-client-id": awxId.trim(), "x-api-key": awxKey.trim() }, signal: AbortSignal.timeout(T) });
    if (!r.ok) return { ok: false, detail: `Connexion refusée par Airwallex (${r.status}).`, fix: "Vérifie le Client ID et la clé API (Airwallex → Paramètres → Développeur → Clés API)." };
    const { token } = (await r.json()) as { token: string };
    const b = await get("https://api.airwallex.com/api/v1/balances/current", { Authorization: `Bearer ${token}` });
    if (!b.ok) return { ok: false, detail: `Clé valide mais pas d'accès aux soldes (${b.status}).`, fix: "Donne à la clé la permission de lecture « Balances »." };
    const list = ((b.body as unknown as { currency: string; total_amount?: number }[]) || []).filter((x) => x.total_amount);
    return { ok: true, detail: list.length ? `Soldes : ${list.map((x) => `${Math.round(x.total_amount || 0)} ${x.currency}`).join(", ")}` : "Connecté (aucun solde)." };
  });

  const msgs = await db.message.count().catch(() => 0);
  if (uniKey && !dmTok && !dmId0 && !msgs) out.push({ key: "UNIPILE_SYNC", label: "Messages importés", ok: false, detail: "Aucun message importé pour l'instant.", fix: "Prospection → Messagerie → « Connecter et importer »." });

  await setConfig("INTEGRATION_HEALTH", JSON.stringify({ at: new Date().toISOString(), checks: out }));
  return out;
}

export async function lastHealth(): Promise<{ at: string; checks: Check[] } | null> {
  const v = await getConfig("INTEGRATION_HEALTH");
  try { return v ? JSON.parse(v) : null; } catch { return null; }
}
