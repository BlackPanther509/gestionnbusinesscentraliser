import { db } from "./db";
import { encrypt, decrypt, isEncrypted } from "./crypto";

/** Toutes les clés d'intégration : modifiables depuis Réglages > Intégrations (stockées en base)
 *  ou via variables d'environnement (prioritaires si définies côté hébergeur). */
export const INTEGRATIONS = [
  { group: "IA", keys: [
    { key: "ANTHROPIC_API_KEY", label: "Clé API Anthropic (Claude)", secret: true, help: "console.anthropic.com → API Keys" },
    { key: "GROQ_API_KEY", label: "Clé Groq (écoute des vidéos)", secret: true, help: "console.groq.com → API Keys → Create API Key. Sert à transcrire ce que tu dis dans tes vidéos." },
  ]},
  { group: "Paiements (Stripe)", keys: [
    { key: "STRIPE_SECRET_KEY", label: "Clé secrète Stripe (sk_live_…)", secret: true, help: "dashboard.stripe.com → Développeurs → Clés API" },
    { key: "STRIPE_WEBHOOK_SECRET", label: "Secret de signature webhook (whsec_…)", secret: true, help: "Webhook vers {APP_URL}/api/webhooks/stripe — événements : checkout.session.completed, invoice.paid, charge.succeeded, charge.refunded" },
  ]},
  { group: "Rendez-vous (Calendly)", keys: [
    { key: "CALENDLY_TOKEN", label: "Personal Access Token Calendly", secret: true, help: "calendly.com → Integrations → API & Webhooks. Le webhook est créé automatiquement via le bouton ci-dessous." },
    { key: "CALENDLY_WEBHOOK_SIGNING_KEY", label: "Clé de signature webhook (auto)", secret: true, help: "Remplie automatiquement à la création du webhook" },
  ]},
  { group: "Appels (Fathom)", keys: [
    { key: "FATHOM_API_KEY", label: "Clé API Fathom", secret: true, help: "fathom.video → Settings → API Access. Webhook : {APP_URL}/api/webhooks/fathom" },
    { key: "FATHOM_WEBHOOK_SECRET", label: "Secret webhook Fathom (whsec_…)", secret: true, help: "Affiché à la création du webhook dans Fathom" },
  ]},
  { group: "Emails (Resend)", keys: [
    { key: "RESEND_API_KEY", label: "Clé API Resend", secret: true, help: "resend.com → API Keys (domaine vérifié requis)" },
    { key: "EMAIL_FROM", label: "Expéditeur", secret: false, help: "ex : Ton Nom <contact@tondomaine.com>" },
  ]},
  { group: "Instagram / Facebook (Meta Graph API)", keys: [
    { key: "META_ACCESS_TOKEN", label: "Token d'accès long (Page/Instagram)", secret: true, help: "developers.facebook.com → app Business → instagram_basic, instagram_manage_insights, instagram_content_publish, pages_read_engagement" },
    { key: "INSTAGRAM_BUSINESS_ID", label: "ID du compte Instagram Business", secret: false, help: "Graph API Explorer : me/accounts?fields=instagram_business_account" },
    { key: "INSTAGRAM_STATS_IDS", label: "Autres comptes Instagram suivis (ID, séparés par une virgule)", secret: false, help: "Leurs statistiques s'ajoutent à celles du compte principal. Le compte principal reste celui qui publie." },
  ]},
  { group: "Messages Instagram (en direct avec Meta, gratuit)", keys: [
    { key: "INSTAGRAM_DM_TOKEN", label: "Jeton des messages Instagram", secret: true, help: "developers.facebook.com → ton app → Cas d'utilisation → Instagram → API setup with Unified login → 2. Générez des tokens d'accès" },
    { key: "INSTAGRAM_DM_ID", label: "ID du compte Instagram des messages", secret: false, help: "Le compte dont tu veux les messages (ex : tedd.metaelite). Si vide, le compte des statistiques est utilisé." },
    { key: "META_APP_SECRET", label: "Clé secrète de l'app Meta", secret: true, help: "developers.facebook.com → ton app → Paramètres de l'app → Général → Clé secrète. Webhook : {APP_URL}/api/webhooks/instagram" },
  ]},
  { group: "Publicité Meta (Ads Manager — Facebook & Instagram Ads)", keys: [
    { key: "META_ADS_ACCOUNT_ID", label: "ID du compte publicitaire (act_…)", secret: false, help: "Gestionnaire de publicités → menu des comptes → numéro du compte. Paramètres d'URL à mettre sur tes pubs : utm_source=facebook&utm_medium=ads&utm_campaign={{campaign.name}}&utm_content={{ad.id}}" },
    { key: "META_ADS_TOKEN", label: "Token avec la permission ads_read", secret: true, help: "Utilisateur système Business Manager (n'expire pas) ou token long. Si vide, le token Instagram ci-dessus est utilisé." },
  ]},
  { group: "YouTube", keys: [
    { key: "GOOGLE_CLIENT_ID", label: "ID client Google (OAuth)", secret: false, help: "Pour la courbe de rétention. console.cloud.google.com → APIs et services → Identifiants → Créer → ID client OAuth → Application Web" },
    { key: "GOOGLE_CLIENT_SECRET", label: "Code secret du client Google", secret: true, help: "Affiché avec l'ID client. Enregistre les deux, puis clique sur « Connecter ma chaîne YouTube »." },
    { key: "YOUTUBE_REFRESH_TOKEN", label: "Jeton YouTube (auto)", secret: true, help: "Rempli automatiquement à la connexion." },
    { key: "YOUTUBE_API_KEY", label: "Clé API YouTube Data v3 (sans connexion)", secret: true, help: "Inutile si ta chaîne est connectée ci-dessus : cette clé donne les vues et les likes, pas la rétention. console.cloud.google.com → API YouTube Data v3 → Identifiants" },
    { key: "YOUTUBE_CHANNEL_ID", label: "ID de la chaîne (UC…)", secret: false, help: "youtube.com/account_advanced" },
  ]},
  { group: "TikTok", keys: [
    { key: "TIKTOK_CLIENT_KEY", label: "Clé client TikTok (Client key)", secret: false, help: "developers.tiktok.com → Manage apps → ton app → Sandbox → Client key" },
    { key: "TIKTOK_CLIENT_SECRET", label: "Clé secrète TikTok (Client secret)", secret: true, help: "Juste sous la clé client. Enregistre les deux, puis clique sur « Connecter mon compte TikTok »." },
    { key: "TIKTOK_ACCESS_TOKEN", label: "Jeton d'accès (auto)", secret: true, help: "Rempli automatiquement à la connexion, renouvelé chaque jour." },
    { key: "TIKTOK_REFRESH_TOKEN", label: "Jeton de renouvellement (auto)", secret: true, help: "Rempli automatiquement à la connexion." },
  ]},
  { group: "Messagerie unifiée (Unipile — Instagram & Facebook)", keys: [
    { key: "UNIPILE_DSN", label: "DSN Unipile (ex : api8.unipile.com:13851)", secret: false, help: "dashboard.unipile.com" },
    { key: "UNIPILE_API_KEY", label: "Clé API Unipile", secret: true, help: "Webhook messages : {APP_URL}/api/webhooks/unipile?token={WEBHOOK_TOKEN}" },
  ]},
  { group: "Banque Mercury", keys: [
    { key: "MERCURY_API_TOKEN", label: "Jeton API Mercury (lecture seule)", secret: true, help: "app.mercury.com → Settings → API Tokens → Add token → « Read Only » (pas besoin de liste d'IP). Colle le jeton complet (secret-token:mercury_production_…)." },
  ]},
  { group: "Banque Airwallex", keys: [
    { key: "AIRWALLEX_CLIENT_ID", label: "Client ID Airwallex", secret: false, help: "webapp.airwallex.com → Paramètres → Développeur → Clés API → Créer une clé (restreinte, permission de lecture « Balances / Solde » suffit)." },
    { key: "AIRWALLEX_API_KEY", label: "Clé API Airwallex", secret: true, help: "Affichée une seule fois à la création : copie-la tout de suite." },
  ]},
  { group: "Sécurité", keys: [
    { key: "WEBHOOK_TOKEN", label: "Jeton webhooks génériques", secret: true, help: "Généré automatiquement — à mettre dans les URLs Unipile / Zapier / Make" },
  ]},
] as const;

const cache = new Map<string, { v: string | null; t: number }>();

export async function getConfig(key: string): Promise<string | null> {
  const env = process.env[key];
  if (env) return env;
  const c = cache.get(key);
  if (c && Date.now() - c.t < 10_000) return c.v;
  const row = await db.setting.findUnique({ where: { key } });
  let v = row?.value ? decrypt(row.value) : null;
  // ancienne valeur en clair : chiffrée au passage
  if (row?.value && v && isSecret(key) && !isEncrypted(row.value)) await db.setting.update({ where: { key }, data: { value: encrypt(v) } }).catch(() => {});
  if (v === "") v = null;
  cache.set(key, { v, t: Date.now() });
  return v;
}

export async function requireConfig(key: string): Promise<string> {
  const v = await getConfig(key);
  if (!v) throw new Error(`Intégration non configurée : ${key} (Réglages → Intégrations)`);
  return v;
}

export async function setConfig(key: string, value: string) {
  cache.delete(key);
  if (!value) {
    await db.setting.deleteMany({ where: { key } });
    return;
  }
  const stored = isSecret(key) ? encrypt(value) : value;
  await db.setting.upsert({ where: { key }, create: { key, value: stored }, update: { value: stored } });
}

const SECRET_KEYS = new Set<string>([...INTEGRATIONS.flatMap((g) => g.keys.filter((k) => k.secret).map((k) => k.key as string)), "CRON_SECRET", "WEBHOOK_TOKEN"]);
export function isSecret(key: string) {
  return SECRET_KEYS.has(key);
}

/** Chiffre toutes les clés encore stockées en clair. */
export async function encryptStoredSecrets() {
  const rows = await db.setting.findMany({ where: { key: { in: [...SECRET_KEYS] } } });
  let n = 0;
  for (const r of rows) if (r.value && !isEncrypted(r.value)) { await db.setting.update({ where: { key: r.key }, data: { value: encrypt(r.value) } }); n++; }
  return n;
}

export function appUrl() {
  return (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");
}

export async function webhookToken() {
  let t = await getConfig("WEBHOOK_TOKEN");
  if (!t) {
    t = crypto.randomUUID().replace(/-/g, "");
    await setConfig("WEBHOOK_TOKEN", t);
  }
  return t;
}
