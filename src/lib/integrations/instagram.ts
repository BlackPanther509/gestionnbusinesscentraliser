import { createHmac, timingSafeEqual } from "crypto";
import { db } from "../db";
import { appUrl, getConfig, requireConfig, setConfig, webhookToken } from "../config";
import { recordMessage, messagesSince } from "./unipile";

/**
 * Messages Instagram en direct avec Meta (gratuit, sans intermédiaire).
 * Les conversations sont identifiées par « ig:<identifiant Instagram de la personne> ».
 * Règle de Meta : la personne écrit en premier, puis on a 24 h pour répondre par l'API.
 */
const G = "https://graph.facebook.com/v25.0";
export const isMetaChat = (chatId?: string | null) => !!chatId?.startsWith("ig:");

async function dmToken() {
  return (await getConfig("INSTAGRAM_DM_TOKEN")) || (await requireConfig("META_ACCESS_TOKEN"));
}

/** Vrai dès qu'un compte est choisi pour les messages : tout passe par Meta, Unipile n'est plus appelé. */
export const usesMeta = async () => !!((await getConfig("INSTAGRAM_DM_TOKEN")) || (await getConfig("INSTAGRAM_DM_ID")));

/** Ce qu'il manque encore pour recevoir les messages, en clair. */
export async function missingForMessages() {
  const m: string[] = [];
  if (!(await getConfig("INSTAGRAM_DM_TOKEN"))) m.push("le jeton des messages Instagram");
  if (!(await getConfig("META_APP_SECRET"))) m.push("la clé secrète de l'app Meta");
  return m;
}

/** Compte dont on lit les messages : peut être différent du compte suivi pour les statistiques. */
async function dmAccount() {
  return ((await getConfig("INSTAGRAM_DM_ID")) || (await requireConfig("INSTAGRAM_BUSINESS_ID"))).trim();
}

async function call(path: string, init: RequestInit = {}) {
  const r = await fetch(`${G}/${path}`, { ...init, headers: { Authorization: `Bearer ${await dmToken()}`, "content-type": "application/json" }, signal: AbortSignal.timeout(15_000) });
  const body = await r.json().catch(() => ({}));
  if (!r.ok || body?.error) {
    const e = body?.error || {};
    if (e.error_subcode === 2534022 || /outside (of )?(the )?allowed window/i.test(e.message || "")) throw new Error("Instagram bloque cet envoi : plus de 24 h depuis le dernier message de la personne. Réponds-lui depuis l'app Instagram.");
    if (e.code === 190) throw new Error("Jeton Instagram expiré ou révoqué : génère-en un nouveau et colle-le dans Réglages → Intégrations.");
    if (e.code === 200 || e.code === 10 || e.code === 3) throw new Error(`Autorisation Instagram manquante (instagram_manage_messages) : ${e.message}`);
    throw new Error(`Instagram : ${e.message || `erreur ${r.status}`}`);
  }
  return body;
}

/** Vérifie que l'appel vient bien de Meta (signature calculée avec la clé secrète de l'app). */
export async function validSignature(raw: string, header: string | null) {
  const secret = await getConfig("META_APP_SECRET");
  if (!secret || !header) return false;
  const a = Buffer.from(header), b = Buffer.from(`sha256=${createHmac("sha256", secret.trim()).update(raw, "utf8").digest("hex")}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

type Attachment = { type?: string };
type IgMessaging = {
  sender?: { id?: string }; recipient?: { id?: string }; timestamp?: number;
  message?: { mid?: string; text?: string; is_echo?: boolean; is_self?: boolean; is_deleted?: boolean; is_unsupported?: boolean; attachments?: Attachment[]; reply_to?: { story?: unknown } };
};

const KIND: Record<string, string> = { image: "Photo", video: "Vidéo", audio: "Message vocal", file: "Fichier", share: "Publication partagée", ig_post: "Publication partagée", ig_reel: "Reel partagé", reel: "Reel partagé", story_mention: "Mention dans sa story", sticker: "Sticker" };
const textOf = (text?: string, att?: Attachment[]) => text || (att?.length ? att.map((a) => `[${KIND[a.type || ""] || "Pièce jointe"}]`).join(" ") : "[Contenu partagé ou non lisible ici : ouvre-le dans Instagram]");

/** Nom et pseudo : lus une seule fois, à la première prise de contact. */
async function person(id: string) {
  const chatId = `ig:${id}`;
  const known = (await db.lead.findUnique({ where: { externalChatId: chatId }, select: { name: true, handle: true } })) || (await db.conversation.findUnique({ where: { externalChatId: chatId }, select: { name: true, handle: true } }));
  if (known && known.name !== "Inconnu") return { name: known.name, handle: known.handle };
  return (await profile(id).catch(() => null)) || { name: "Inconnu", handle: null };
}

/** Fiche de la personne ; à défaut, son pseudo lu dans la conversation. */
async function profile(id: string) {
  try {
    const p = (await call(`${id}?fields=name,username`)) as { name?: string; username?: string };
    if (p.name || p.username) return { name: p.name || (p.username as string), handle: p.username || null };
  } catch (e) {
    const u = await participant(id).catch(() => null);
    if (u) return { name: u, handle: u };
    throw e;
  }
  const u = await participant(id);
  return u ? { name: u, handle: u } : null;
}

async function participant(id: string) {
  const r = (await call(`${await dmAccount()}/conversations?platform=instagram&user_id=${id}&fields=participants`)) as { data?: IgConv[] };
  return r.data?.[0]?.participants?.data?.find((p) => p.id === id)?.username || null;
}

/** Retrouve le nom des personnes encore affichées « Inconnu ». Renvoie la raison donnée par Meta s'il en reste. */
export async function nameUnknown() {
  const where = { name: "Inconnu", externalChatId: { startsWith: "ig:" } };
  const ids = new Set([...(await db.conversation.findMany({ where, select: { externalChatId: true }, take: 20 })), ...(await db.lead.findMany({ where, select: { externalChatId: true }, take: 20 }))].map((x) => x.externalChatId as string));
  let why = "";
  for (const chat of ids) {
    try {
      const p = await profile(chat.slice(3));
      if (!p) { why = "Meta ne donne pas de nom"; continue; }
      const data = { name: p.name, handle: p.handle, profileUrl: p.handle ? `https://instagram.com/${p.handle}` : null };
      await db.conversation.updateMany({ where: { externalChatId: chat }, data });
      await db.lead.updateMany({ where: { externalChatId: chat }, data });
    } catch (e) { why = (e as Error).message; }
  }
  return why;
}

async function store(otherId: string, m: { text: string; outgoing: boolean; mid?: string | null; at: Date }, who?: { name: string; handle: string | null }) {
  const p = who || (await person(otherId));
  await recordMessage({ chatId: `ig:${otherId}`, platform: "INSTAGRAM", name: p.name, handle: p.handle, profileUrl: p.handle ? `https://instagram.com/${p.handle}` : null, text: m.text, outgoing: m.outgoing, externalId: m.mid || null, at: m.at });
}

/** Message reçu en temps réel (ou envoyé depuis l'app Instagram : « echo »). */
export async function handleInstagramWebhook(body: { object?: string; entry?: { messaging?: IgMessaging[] }[] }) {
  if (body.object !== "instagram") return 0;
  const since = await messagesSince();
  let n = 0;
  for (const e of body.entry || []) for (const ev of e.messaging || []) {
    const m = ev.message;
    if (!m || m.is_deleted || m.is_self) continue;
    const other = m.is_echo ? ev.recipient?.id : ev.sender?.id;
    const text = textOf(m.text, m.attachments);
    const at = ev.timestamp ? new Date(ev.timestamp) : new Date();
    if (!other || !text || at < since) continue;
    await store(other, { text, outgoing: !!m.is_echo, mid: m.mid, at });
    n++;
  }
  console.log(`instagram webhook : ${(body.entry || []).reduce((t, e) => t + (e.messaging?.length || 0), 0)} évènement(s), ${n} message(s) enregistré(s)`);
  await setConfig("INSTAGRAM_DM_LAST", new Date().toISOString());
  return n;
}

export async function sendInstagramMessage(chatId: string, text: string) {
  const ig = await dmAccount();
  return (await call(`${ig}/messages`, { method: "POST", body: JSON.stringify({ recipient: { id: chatId.slice(3) }, message: { text } }) })) as { message_id?: string };
}

/** Appel au nom de l'app Meta elle-même (identifiant + clé secrète enregistrés dans les réglages). */
async function appCall(init?: { method: string; body: URLSearchParams }) {
  const id = ((await call("app?fields=id")) as { id: string }).id;
  const r = await fetch(`${G}/${id}/subscriptions`, { ...init, headers: { Authorization: `Bearer ${id}|${(await requireConfig("META_APP_SECRET")).trim()}` }, signal: AbortSignal.timeout(20_000) });
  const b = await r.json().catch(() => ({}));
  if (!r.ok || b?.error) throw new Error(`Branchement Meta : ${b?.error?.error_user_msg || b?.error?.message || `erreur ${r.status}`}`);
  return b;
}

/** Vrai si l'app Meta sait où envoyer les messages (adresse enregistrée + champ « messages »). */
export async function webhookReady() {
  const b = (await appCall()) as { data?: { object?: string; active?: boolean; callback_url?: string; fields?: { name?: string }[] }[] };
  return !!b.data?.some((x) => x.object === "instagram" && x.active && x.callback_url?.endsWith("/api/webhooks/instagram") && x.fields?.some((f) => f.name === "messages"));
}

/** Enregistre l'adresse du dashboard dans l'app Meta, puis demande chaque nouveau message du compte. */
export async function subscribeInstagram() {
  const ig = await dmAccount();
  if (!(await webhookReady())) await appCall({ method: "POST", body: new URLSearchParams({ object: "instagram", callback_url: `${appUrl()}/api/webhooks/instagram`, verify_token: await webhookToken(), fields: "messages", include_values: "true" }) });
  await call(`${ig}/subscribed_apps?subscribed_fields=messages`, { method: "POST" });
}

/** Filet de sécurité : tant que le dashboard est ouvert, les messages sont aussi relus chez Meta (au plus une fois par minute). */
export async function autoSync() {
  if (!(await getConfig("INSTAGRAM_DM_TOKEN"))) return;
  const last = Number((await getConfig("INSTAGRAM_SYNC_AT")) || 0);
  if (Date.now() - last < 60_000) return;
  await setConfig("INSTAGRAM_SYNC_AT", String(Date.now()));
  await syncInstagramMessages();
}

/** Ce que Meta laisse voir à l'app, en clair. */
export async function seenByMeta() {
  const v = await getConfig("INSTAGRAM_DM_SEEN");
  if (!v) return "";
  const s = JSON.parse(v) as { conversations: number; last: string | null; names?: string[] };
  return `Meta donne accès à ${s.conversations} conversation(s)${s.names?.length ? ` (${s.names.join(", ")})` : ""}${s.last ? `, dernier message le ${new Date(s.last).toLocaleString("fr-FR", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })} (Jakarta)` : ""}.`;
}

type IgConv = { participants?: { data?: { id: string; username?: string }[] }; messages?: { data?: { id: string; created_time: string; message?: string; from?: { id?: string; username?: string }; attachments?: { data?: Attachment[] } }[] } };

/** Rattrapage : messages arrivés depuis l'activation et pas encore dans le dashboard. */
export async function syncInstagramMessages() {
  const ig = await dmAccount();
  const me = (await call(`${ig}?fields=username`)) as { username?: string };
  const r = (await call(`${ig}/conversations?platform=instagram&limit=25&fields=${encodeURIComponent("participants,messages.limit(20){id,created_time,from,message,attachments,is_unsupported}")}`)) as { data?: IgConv[] };
  const since = await messagesSince();
  const all = (r.data || []).flatMap((c) => c.messages?.data || []).map((m) => m.created_time).sort((a, b) => +new Date(b) - +new Date(a));
  await setConfig("INSTAGRAM_DM_SEEN", JSON.stringify({ conversations: (r.data || []).length, last: all[0] || null, names: (r.data || []).map((c) => c.participants?.data?.find((p) => p.username !== me.username && p.id !== ig)?.username || "sans pseudo").slice(0, 5) }));
  let n = 0;
  for (const c of r.data || []) {
    const other = c.participants?.data?.find((p) => p.username !== me.username && p.id !== ig);
    if (!other) continue;
    for (const m of [...(c.messages?.data || [])].reverse()) {
      const at = new Date(m.created_time);
      const text = textOf(m.message, m.attachments?.data);
      if (!text || at < since) continue;
      if ((await db.message.findUnique({ where: { externalId: m.id }, select: { id: true } })) || (await db.convMessage.findUnique({ where: { externalId: m.id }, select: { id: true } }))) continue;
      await store(other.id, { text, outgoing: m.from?.username === me.username, mid: m.id, at }, { name: other.username || "Inconnu", handle: other.username || null });
      n++;
    }
  }
  return n;
}
