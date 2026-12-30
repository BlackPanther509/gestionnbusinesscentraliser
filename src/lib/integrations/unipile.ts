import { db } from "../db";
import { requireConfig, appUrl, webhookToken, getConfig, setConfig } from "../config";
import type { Platform } from "@prisma/client";

const EXPIRED = "Cette conversation passait par Unipile, dont l'essai est terminé. Réponds depuis l'app Instagram.";

async function base() {
  const dsn = (await requireConfig("UNIPILE_DSN")).replace(/^https?:\/\//, "").replace(/\/$/, "");
  return { url: `https://${dsn}/api/v1`, key: await requireConfig("UNIPILE_API_KEY") };
}

async function uni(path: string, init: RequestInit = {}) {
  const b = await base();
  const r = await fetch(b.url + path, { ...init, headers: { "X-API-KEY": b.key, accept: "application/json", ...(init.headers || {}) } });
  if (!r.ok) throw new Error(r.status === 401 ? EXPIRED : `Unipile ${r.status}: ${await r.text()}`);
  return r.json();
}

const toPlatform = (t?: string): Platform => {
  const x = (t || "").toUpperCase();
  return x.includes("LINKEDIN") ? "LINKEDIN" : x.includes("INSTAGRAM") ? "INSTAGRAM" : x.includes("MESSENGER") || x.includes("FACEBOOK") ? "FACEBOOK" : x.includes("TIKTOK") ? "TIKTOK" : "OTHER";
};

/** Applique un message (entrant ou sortant) sur le lead : statuts + délais de réponse calculés automatiquement. */
export async function recordMessage(opts: {
  chatId: string; platform: Platform; name: string; profileUrl?: string | null; handle?: string | null;
  text: string; outgoing: boolean; externalId?: string | null; at: Date; authorId?: string | null;
}) {
  let lead = await db.lead.findUnique({ where: { externalChatId: opts.chatId } });
  // personne pas encore dans le CRM : le message attend dans « À trier », tu décides de l'envoyer dans le pipeline
  if (!lead && !opts.authorId) {
    const { storeConversationMessage } = await import("../conversations");
    await storeConversationMessage({ chatId: opts.chatId, platform: opts.platform, name: opts.name, profileUrl: opts.profileUrl, handle: opts.handle, text: opts.text, outgoing: opts.outgoing, externalId: opts.externalId, at: opts.at });
    return null;
  }
  const created = !lead;
  if (!lead) {
    lead = await db.lead.create({
      data: {
        name: opts.name || "Inconnu", channel: opts.platform, externalChatId: opts.chatId, profileUrl: opts.profileUrl, handle: opts.handle,
        medium: opts.outgoing ? "SETTING" : "INBOUND", status: opts.outgoing ? "CONTACTED" : "REPLIED",
        contactedAt: opts.outgoing ? opts.at : null, repliedAt: opts.outgoing ? null : opts.at, hook: opts.outgoing ? opts.text.slice(0, 280) : null,
      },
    });
  }
  if (opts.externalId) {
    const exists = await db.message.findUnique({ where: { externalId: opts.externalId } });
    if (exists) return lead;
  }
  await db.message.create({
    data: { leadId: lead.id, direction: opts.outgoing ? "OUT" : "IN", text: opts.text, externalId: opts.externalId, sentAt: opts.at, authorId: opts.authorId },
  });
  if (!opts.outgoing && Date.now() - opts.at.getTime() < 36e5) {
    const { notify } = await import("../notify");
    await notify({ kind: "MESSAGE", title: `${lead.name} t'a écrit`, body: opts.text.slice(0, 120), href: `/prospection/inbox?vue=pipeline&lead=${lead.id}`, to: [lead.setterId] }).catch(() => {});
  }
  const data: Record<string, unknown> = { lastMessageAt: opts.at };
  if (created) return db.lead.update({ where: { id: lead.id }, data });
  if (opts.outgoing) {
    if (!lead.contactedAt) { data.contactedAt = opts.at; data.hook = lead.hook ?? opts.text.slice(0, 280); }
    if (lead.status === "NEW") data.status = "CONTACTED";
    if (lead.status === "FOLLOW_UP") { data.followUpCount = lead.followUpCount + 1; data.status = "CONTACTED"; data.nextFollowUpAt = null; }
    if (lead.repliedAt && !lead.respondedAt) data.respondedAt = opts.at;
  } else {
    if (!lead.repliedAt) data.repliedAt = opts.at;
    if (["NEW", "CONTACTED", "FOLLOW_UP"].includes(lead.status)) data.status = "REPLIED";
    else if (lead.status === "REPLIED") data.status = "CONVERSATION";
    data.nextFollowUpAt = null;
  }
  return db.lead.update({ where: { id: lead.id }, data });
}

type UnipileWebhook = {
  event?: string; account_type?: string; chat_id: string; message_id?: string; message?: string; timestamp?: string;
  sender?: { attendee_name?: string; attendee_profile_url?: string; attendee_provider_id?: string };
  attendees?: { attendee_name?: string; attendee_profile_url?: string }[];
  account_info?: { user_id?: string };
  is_sender?: boolean;
};

/** Date à partir de laquelle les messages sont pris en compte (aucun historique importé). */
export async function messagesSince() {
  let v = await getConfig("MESSAGES_SINCE");
  if (!v) { v = new Date().toISOString(); await setConfig("MESSAGES_SINCE", v); }
  return new Date(v);
}

export async function handleUnipileWebhook(p: UnipileWebhook) {
  if (!p.chat_id || !p.message) return;
  if (p.timestamp && new Date(p.timestamp) < (await messagesSince())) return; // ancien message : ignoré
  if (/LINKEDIN/i.test(p.account_type || "")) return; // LinkedIn n'est pas utilisé
  const outgoing = Boolean(p.is_sender) || (p.account_info?.user_id && p.sender?.attendee_provider_id === p.account_info.user_id) || false;
  const other = outgoing ? p.attendees?.[0] : p.sender;
  await recordMessage({
    chatId: p.chat_id, platform: toPlatform(p.account_type), name: other?.attendee_name || "Inconnu", profileUrl: other?.attendee_profile_url,
    text: p.message, outgoing: !!outgoing, externalId: p.message_id, at: p.timestamp ? new Date(p.timestamp) : new Date(),
  });
}

export async function sendUnipileMessage(chatId: string, text: string) {
  const b = await base();
  const fd = new FormData();
  fd.set("text", text);
  const r = await fetch(`${b.url}/chats/${chatId}/messages`, { method: "POST", headers: { "X-API-KEY": b.key }, body: fd });
  if (!r.ok) throw new Error(r.status === 401 ? EXPIRED : `Unipile ${r.status}: ${await r.text()}`);
  return r.json() as Promise<{ message_id?: string }>;
}

/** Crée (une seule fois) le webhook Unipile qui pousse chaque nouveau message dans l'app en temps réel. */
export async function ensureUnipileWebhook() {
  const url = `${appUrl()}/api/webhooks/unipile?token=${await webhookToken()}`;
  if ((await getConfig("UNIPILE_WEBHOOK_URL")) === url) return "déjà actif";
  const list = await uni("/webhooks").catch(() => ({ items: [] }));
  const exists = (list.items || []).some((w: { request_url?: string }) => w.request_url === url);
  if (!exists) await uni("/webhooks", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ request_url: url, source: "messaging", name: "Tenacity Dashboard" }) });
  await setConfig("UNIPILE_WEBHOOK_URL", url);
  return exists ? "déjà actif" : "créé";
}

/** Comptes connectés dans Unipile (Instagram, Messenger, WhatsApp…). */
export async function unipileAccounts() {
  const r = await uni("/accounts");
  return (r.items || []) as { id: string; type?: string; name?: string }[];
}

/** Rattrapage : importe les dernières conversations de chaque compte et leurs messages. */
export async function syncUnipile() {
  await ensureUnipileWebhook().catch(() => {});
  const since = await messagesSince();
  const chats = await uni(`/chats?limit=100&after=${encodeURIComponent(since.toISOString())}`);
  let n = 0;
  for (const c of chats.items || []) {
    if (/LINKEDIN/i.test(c.account_type || "")) continue; // LinkedIn n'est pas utilisé
    const atts = await uni(`/chats/${c.id}/attendees`).catch(() => ({ items: [] }));
    const other = (atts.items || []).find((a: { is_self?: number | boolean }) => !a.is_self) || {};
    const msgs = await uni(`/chats/${c.id}/messages?limit=30`);
    for (const m of [...(msgs.items || [])].reverse()) {
      if (!m.text || new Date(m.timestamp) < since) continue; // seulement les messages reçus depuis l'activation
      await recordMessage({
        chatId: c.id, platform: toPlatform(c.account_type), name: other.name || c.name || "Inconnu", profileUrl: other.profile_url,
        text: m.text, outgoing: Boolean(m.is_sender), externalId: m.id, at: new Date(m.timestamp),
      });
      n++;
    }
  }
  return n;
}
