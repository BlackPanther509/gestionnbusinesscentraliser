import { db } from "./db";
import type { Platform } from "@prisma/client";

type Incoming = { chatId: string; platform: Platform; name: string; profileUrl?: string | null; handle?: string | null; context?: string | null; text: string; outgoing: boolean; externalId?: string | null; at: Date };

/** Message d'une personne pas encore dans le CRM : rangé dans « À trier », rien n'arrive dans le pipeline. */
export async function storeConversationMessage(m: Incoming) {
  const existed = await db.conversation.findUnique({ where: { externalChatId: m.chatId }, select: { id: true } });
  const conv = await db.conversation.upsert({
    where: { externalChatId: m.chatId },
    create: { externalChatId: m.chatId, platform: m.platform, name: m.name || "Inconnu", profileUrl: m.profileUrl, handle: m.handle, context: m.context },
    update: { ...(m.name && m.name !== "Inconnu" ? { name: m.name } : {}), ...(m.profileUrl ? { profileUrl: m.profileUrl } : {}) },
  });
  if (m.externalId && (await db.convMessage.findUnique({ where: { externalId: m.externalId } }))) return conv;
  if (!m.outgoing && (!existed || Date.now() - m.at.getTime() < 36e5)) {
    const { notify } = await import("./notify");
    await notify({ kind: "MESSAGE", title: `Nouveau message ${m.platform === "YOUTUBE" ? "YouTube" : m.platform.charAt(0) + m.platform.slice(1).toLowerCase()} : ${m.name}`, body: m.text.slice(0, 120), href: `/prospection/inbox?vue=trier&conv=${conv.id}` }).catch(() => {});
  }
  await db.convMessage.create({ data: { conversationId: conv.id, direction: m.outgoing ? "OUT" : "IN", text: m.text, externalId: m.externalId, sentAt: m.at } });
  const newer = !conv.lastMessageAt || m.at >= conv.lastMessageAt;
  return db.conversation.update({
    where: { id: conv.id },
    data: {
      ...(newer ? { lastMessageAt: m.at, lastText: `${m.outgoing ? "Toi : " : ""}${m.text}`.slice(0, 200) } : {}),
      ...(m.outgoing ? { unread: 0 } : { unread: { increment: 1 } }),
      // une conversation ignorée revient à trier dès qu'il s'y passe quelque chose, des deux côtés
      ...(newer && conv.status === "IGNORED" ? { status: "PENDING" } : {}),
    },
  });
}

/** Envoie la personne dans le pipeline : crée le prospect avec tout l'historique de la conversation. */
export async function transferConversation(id: string, opts: { setterId?: string | null; status?: string | null } = {}) {
  const conv = await db.conversation.findUniqueOrThrow({ where: { id }, include: { messages: { orderBy: { sentAt: "asc" } } } });
  if (conv.leadId) return conv.leadId;
  const firstOut = conv.messages.find((m) => m.direction === "OUT");
  const firstIn = conv.messages.find((m) => m.direction === "IN");
  const weStarted = !!firstOut && (!firstIn || firstOut.sentAt < firstIn.sentAt);
  const lead = await db.lead.create({
    data: {
      name: conv.name, channel: conv.platform, externalChatId: conv.externalChatId, profileUrl: conv.profileUrl, handle: conv.handle,
      medium: weStarted ? "SETTING" : "INBOUND",
      // une personne transférée depuis la messagerie arrive toujours dans la première étape
      status: "NEW",
      setterId: opts.setterId || null,
      contactedAt: null, repliedAt: null, respondedAt: null,
      hook: weStarted ? firstOut?.text.slice(0, 280) : null,
      lastMessageAt: conv.lastMessageAt, notes: conv.context ? `Origine : ${conv.context}` : null,
    },
  });
  if (conv.messages.length) {
    // un identifiant externe déjà utilisé ne doit jamais faire perdre un message de l'historique
    const ids = conv.messages.map((m) => m.externalId).filter(Boolean) as string[];
    const taken = new Set((await db.message.findMany({ where: { externalId: { in: ids } }, select: { externalId: true } })).map((m) => m.externalId));
    await db.message.createMany({
      data: conv.messages.map((m) => ({ leadId: lead.id, direction: m.direction, text: m.text, externalId: m.externalId && !taken.has(m.externalId) ? m.externalId : null, sentAt: m.sentAt })),
    });
  }
  await db.conversation.update({ where: { id }, data: { status: "TRANSFERRED", leadId: lead.id, unread: 0 } });
  return lead.id;
}

/** Commentaires YouTube récents sur ta chaîne → conversations à trier (une par personne). */
export async function syncYouTubeComments() {
  const { getConfig } = await import("./config");
  const key = await getConfig("YOUTUBE_API_KEY"), channel = await getConfig("YOUTUBE_CHANNEL_ID");
  if (!key || !channel) return 0;
  const r = await fetch(`https://www.googleapis.com/youtube/v3/commentThreads?part=snippet,replies&allThreadsRelatedToChannelId=${channel}&maxResults=100&order=time&key=${key}`);
  const j = (await r.json()) as { items?: YtThread[]; error?: { message?: string } };
  if (!r.ok) throw new Error(`YouTube : ${j.error?.message || r.status}`);
  let n = 0;
  const { messagesSince } = await import("./integrations/unipile");
  const since = await messagesSince();
  for (const t of j.items || []) {
    const top = t.snippet.topLevelComment.snippet;
    if (new Date(top.publishedAt) < since) continue; // seulement les nouveaux commentaires
    const author = top.authorChannelId?.value;
    if (!author || author === channel) continue;
    const base = { chatId: `yt:${author}`, platform: "YOUTUBE" as Platform, name: top.authorDisplayName, profileUrl: top.authorChannelUrl, context: `Commentaire YouTube https://youtu.be/${top.videoId}` };
    await storeConversationMessage({ ...base, text: top.textOriginal, outgoing: false, externalId: `yt-c-${t.snippet.topLevelComment.id}`, at: new Date(top.publishedAt) });
    n++;
    for (const rep of t.replies?.comments || []) {
      const mine = rep.snippet.authorChannelId?.value === channel;
      if (!mine && rep.snippet.authorChannelId?.value !== author) continue;
      await storeConversationMessage({ ...base, text: rep.snippet.textOriginal, outgoing: mine, externalId: `yt-c-${rep.id}`, at: new Date(rep.snippet.publishedAt) });
    }
  }
  return n;
}

type YtSnippet = { authorDisplayName: string; authorChannelUrl?: string; authorChannelId?: { value: string }; textOriginal: string; publishedAt: string; videoId?: string };
type YtThread = { snippet: { topLevelComment: { id: string; snippet: YtSnippet } }; replies?: { comments: { id: string; snippet: YtSnippet }[] } };
