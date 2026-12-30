import { createHmac, timingSafeEqual } from "crypto";
import { db } from "../db";
import { getConfig, requireConfig, setConfig } from "../config";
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
  message?: { mid?: string; text?: string; is_echo?: boolean; is_self?: boolean; is_deleted?: boolean; attachments?: Attachment[]; reply_to?: { story?: unknown } };
};

const KIND: Record<string, string> = { image: "Photo", video: "Vidéo", audio: "Message vocal", file: "Fichier", share: "Publication partagée", ig_post: "Publication partagée", ig_reel: "Reel partagé", reel: "Reel partagé", story_mention: "Mention dans sa story", sticker: "Sticker" };
const textOf = (text?: string, att?: Attachment[]) => text || (att?.length ? att.map((a) => `[${KIND[a.type || ""] || "Pièce jointe"}]`).join(" ") : "");

/** Nom et pseudo : lus une seule fois, à la première prise de contact. */
async function person(id: string) {
  const chatId = `ig:${id}`;
  const known = (await db.lead.findUnique({ where: { externalChatId: chatId }, select: { name: true, handle: true } })) || (await db.conversation.findUnique({ where: { externalChatId: chatId }, select: { name: true, handle: true } }));
  if (known && known.name !== "Inconnu") return { name: known.name, handle: known.handle };
  try {
    const p = (await call(`${id}?fields=name,username`)) as { name?: string; username?: string };
    return { name: p.name || p.username || "Inconnu", handle: p.username || null };
  } catch { return { name: "Inconnu", handle: null }; }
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
  await setConfig("INSTAGRAM_DM_LAST", new Date().toISOString());
  return n;
}

export async function sendInstagramMessage(chatId: string, text: string) {
  const ig = await dmAccount();
  return (await call(`${ig}/messages`, { method: "POST", body: JSON.stringify({ recipient: { id: chatId.slice(3) }, message: { text } }) })) as { message_id?: string };
}

/** Demande à Meta d'envoyer chaque nouveau message au dashboard. */
export async function subscribeInstagram() {
  const ig = await dmAccount();
  await call(`${ig}/subscribed_apps?subscribed_fields=messages`, { method: "POST" });
}

type IgConv = { participants?: { data?: { id: string; username?: string }[] }; messages?: { data?: { id: string; created_time: string; message?: string; from?: { id?: string; username?: string }; attachments?: { data?: Attachment[] } }[] } };

/** Rattrapage : messages arrivés depuis l'activation et pas encore dans le dashboard. */
export async function syncInstagramMessages() {
  const ig = await dmAccount();
  const me = (await call(`${ig}?fields=username`)) as { username?: string };
  const r = (await call(`${ig}/conversations?platform=instagram&limit=25&fields=${encodeURIComponent("participants,messages.limit(20){id,created_time,from,message,attachments}")}`)) as { data?: IgConv[] };
  const since = await messagesSince();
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
