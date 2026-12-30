"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireSection } from "@/lib/auth";
import { recordMessage, sendUnipileMessage, syncUnipile } from "@/lib/integrations/unipile";
import { isMetaChat, sendInstagramMessage } from "@/lib/integrations/instagram";
import { suggestReplies, runAgent } from "@/lib/agents";
import { getConfig } from "@/lib/config";
import { s, so, d, msg } from "./_h";
import type { LeadStatus, Platform } from "@prisma/client";

export async function saveLead(fd: FormData) {
  const me = await requireSection("prospection");
  const id = s(fd, "id");
  const data = {
    name: s(fd, "name"), email: so(fd, "email"), phone: so(fd, "phone"), handle: so(fd, "handle"), profileUrl: so(fd, "profileUrl"),
    channel: (s(fd, "channel") || "INSTAGRAM") as Platform, medium: s(fd, "medium") || "SETTING", hook: so(fd, "hook"), notes: so(fd, "notes"),
    setterId: so(fd, "setterId") ?? (me.role === "SETTER" ? me.id : null), trackingLinkId: so(fd, "trackingLinkId"), postId: so(fd, "postId"),
    nextFollowUpAt: d(fd, "nextFollowUpAt"),
  };
  if (id) {
    await db.lead.update({ where: { id }, data: { ...data, ...(s(fd, "status") ? { status: s(fd, "status") as LeadStatus } : {}), lostReason: so(fd, "lostReason") } });
    revalidatePath(`/prospection/leads/${id}`);
  } else {
    const l = await db.lead.create({ data: { ...data, status: (s(fd, "status") || "NEW") as LeadStatus } });
    if (fd.get("open")) redirect(`/prospection/leads/${l.id}`);
  }
  revalidatePath("/prospection/pipeline");
}

export async function setLeadStatus(id: string, status: LeadStatus) {
  await requireSection("prospection");
  const lead = await db.lead.findUniqueOrThrow({ where: { id } });
  const now = new Date();
  await db.lead.update({
    where: { id },
    data: {
      status,
      contactedAt: status === "CONTACTED" && !lead.contactedAt ? now : undefined,
      repliedAt: ["REPLIED", "CONVERSATION"].includes(status) && !lead.repliedAt ? now : undefined,
      followUpCount: status === "CONTACTED" && lead.status === "FOLLOW_UP" ? lead.followUpCount + 1 : undefined,
    },
  });
  revalidatePath("/prospection/pipeline");
}

/** Suppression depuis le pipeline : la carte disparaît, on reste sur la page. */
export async function removeLead(id: string) {
  await requireSection("prospection");
  await db.lead.delete({ where: { id } }).catch(() => {});
  revalidatePath("/prospection/pipeline");
}

export async function deleteLead(id: string) {
  await requireSection("prospection");
  await db.lead.delete({ where: { id } });
  redirect("/prospection/pipeline");
}

/** Envoi : en direct par Meta pour les conversations Instagram « ig: », sinon par Unipile. */
const deliver = (chatId: string, text: string) => (isMetaChat(chatId) ? sendInstagramMessage(chatId, text) : sendUnipileMessage(chatId, text));

/** Envoi d'un message : via Meta ou Unipile si la conversation est connectée, sinon simple journalisation. */
export async function sendMessage(fd: FormData) {
  const me = await requireSection("prospection");
  const lead = await db.lead.findUniqueOrThrow({ where: { id: s(fd, "leadId") } });
  const text = s(fd, "text");
  const direction = s(fd, "direction") || "OUT";
  if (!text) return;
  try {
    if (direction === "OUT" && lead.externalChatId && (isMetaChat(lead.externalChatId) || (await getConfig("UNIPILE_API_KEY"))) && fd.get("logOnly") === null) {
      const r = await deliver(lead.externalChatId, text);
      await recordMessage({ chatId: lead.externalChatId, platform: lead.channel, name: lead.name, text, outgoing: true, externalId: r.message_id || null, at: new Date(), authorId: me.id });
    } else {
      const chatId = lead.externalChatId || `manual-${lead.id}`;
      if (!lead.externalChatId) await db.lead.update({ where: { id: lead.id }, data: { externalChatId: chatId } });
      await recordMessage({ chatId, platform: lead.channel, name: lead.name, text, outgoing: direction === "OUT", at: d(fd, "at") || new Date(), authorId: me.id });
    }
  } catch (e) {
    redirect(`/prospection/inbox?lead=${lead.id}&error=${encodeURIComponent(msg(e))}`);
  }
  revalidatePath("/prospection/inbox");
  revalidatePath(`/prospection/leads/${lead.id}`);
}

export async function suggestRepliesAction(leadId: string) {
  await requireSection("prospection");
  try { return { ok: true as const, ...(await suggestReplies(leadId)) }; }
  catch (e) { return { ok: false as const, error: msg(e) }; }
}

export async function syncInboxAction() {
  await requireSection("prospection");
  let n = 0;
  const { usesMeta, missingForMessages } = await import("@/lib/integrations/instagram");
  if (await usesMeta()) {
    const missing = await missingForMessages();
    if (missing.length) redirect(`/prospection/inbox?error=${encodeURIComponent(`Messages Instagram : il manque ${missing.join(" et ")}. À coller dans Réglages → Intégrations → « Messages Instagram (en direct avec Meta, gratuit) ».`)}`);
    let late = "";
    try {
      const { subscribeInstagram, syncInstagramMessages, nameUnknown, seenByMeta } = await import("@/lib/integrations/instagram");
      const { messagesSince } = await import("@/lib/integrations/unipile");
      const { syncYouTubeComments } = await import("@/lib/conversations");
      await runAgent("synchro-messagerie", async () => {
        await messagesSince();
        await subscribeInstagram();
        n = await syncInstagramMessages().catch((e) => { late = ` Rattrapage impossible pour l'instant : ${msg(e)}`; return 0; });
        const why = await nameUnknown().catch((e) => msg(e));
        late += ` ${await seenByMeta()}`;
        if (why) late += ` Nom non récupéré : ${why}`;
        n += await syncYouTubeComments().catch(() => 0);
        return `réception Instagram active · ${n} nouveau(x) message(s)${late}`;
      });
    } catch (e) { redirect(`/prospection/inbox?error=${encodeURIComponent(msg(e))}`); }
    revalidatePath("/prospection/inbox");
    redirect(`/prospection/inbox?vue=trier&notice=${encodeURIComponent(`Réception Instagram active : chaque nouveau message arrive dans « À trier ».${n ? ` ${n} message(s) récupéré(s).` : ""}${late}`)}`);
  }
  try {
    const { unipileAccounts } = await import("@/lib/integrations/unipile");
    const accs = (await unipileAccounts()).filter((a) => !/LINKEDIN/i.test(a.type || ""));
    if (!accs.length) throw new Error("Aucun compte Instagram ou Facebook n'est connecté dans Unipile : dashboard.unipile.com → Accounts → Connect account.");
    const { syncYouTubeComments } = await import("@/lib/conversations");
    const { ensureUnipileWebhook, messagesSince } = await import("@/lib/integrations/unipile");
    await runAgent("synchro-messagerie", async () => {
      await ensureUnipileWebhook();
      await messagesSince();
      n = await syncUnipile();
      n += await syncYouTubeComments().catch(() => 0);
      return `réception active · ${n} nouveau(x) message(s) · comptes : ${accs.map((a) => a.type).join(", ")}`;
    });
  }
  catch (e) { redirect(`/prospection/inbox?error=${encodeURIComponent(msg(e))}`); }
  revalidatePath("/prospection/inbox");
  redirect(`/prospection/inbox?vue=trier&notice=${encodeURIComponent(`Réception active : chaque nouveau message Instagram ou Facebook arrive dans « À trier » en temps réel (l'historique n'est pas importé).${n ? ` ${n} nouveau(x) message(s) récupéré(s).` : ""}`)}`);
}

/** Envoie une conversation « à trier » dans le pipeline. */
export async function transferConversationAction(fd: FormData) {
  const me = await requireSection("prospection");
  const { transferConversation } = await import("@/lib/conversations");
  const leadId = await transferConversation(s(fd, "id"), { setterId: so(fd, "setterId") ?? (me.role === "SETTER" ? me.id : null), status: so(fd, "status") });
  revalidatePath("/prospection/pipeline");
  redirect(`/prospection/inbox?lead=${leadId}&notice=${encodeURIComponent("Prospect ajouté au pipeline avec tout l'historique de la conversation")}`);
}

export async function ignoreConversation(id: string) {
  await requireSection("prospection");
  await db.conversation.update({ where: { id }, data: { status: "IGNORED", unread: 0 } });
  redirect("/prospection/inbox?vue=trier");
}

export async function restoreConversation(id: string) {
  await requireSection("prospection");
  await db.conversation.update({ where: { id }, data: { status: "PENDING" } });
  redirect(`/prospection/inbox?vue=trier&conv=${id}`);
}

/** Répondre depuis « À trier » sans ajouter la personne au CRM. */
export async function replyConversation(fd: FormData) {
  await requireSection("prospection");
  const conv = await db.conversation.findUniqueOrThrow({ where: { id: s(fd, "id") } });
  const text = s(fd, "text");
  if (!text) redirect(`/prospection/inbox?vue=trier&conv=${conv.id}`);
  if (conv.platform === "YOUTUBE") redirect(`/prospection/inbox?vue=trier&conv=${conv.id}&error=${encodeURIComponent("Les réponses aux commentaires YouTube se font depuis YouTube Studio.")}`);
  try {
    const r = await deliver(conv.externalChatId, text);
    const { storeConversationMessage } = await import("@/lib/conversations");
    await storeConversationMessage({ chatId: conv.externalChatId, platform: conv.platform, name: conv.name, text, outgoing: true, externalId: r.message_id || null, at: new Date() });
  } catch (e) { redirect(`/prospection/inbox?vue=trier&conv=${conv.id}&error=${encodeURIComponent(msg(e))}`); }
  redirect(`/prospection/inbox?vue=trier&conv=${conv.id}`);
}

export async function bookAppointment(fd: FormData) {
  const me = await requireSection("prospection");
  const lead = await db.lead.findUniqueOrThrow({ where: { id: s(fd, "leadId") } });
  await db.appointment.create({
    data: { leadId: lead.id, startAt: d(fd, "startAt") || new Date(), closerId: so(fd, "closerId"), setterId: lead.setterId ?? (me.role === "SETTER" ? me.id : null), meetingUrl: so(fd, "meetingUrl") },
  });
  await db.lead.update({ where: { id: lead.id }, data: { status: "BOOKED" } });
  revalidatePath(`/prospection/leads/${lead.id}`);
  revalidatePath("/sales/rdv");
}

export async function changeLeadStatus(fd: FormData) {
  await setLeadStatus(s(fd, "id"), s(fd, "status") as LeadStatus);
  revalidatePath("/prospection/inbox");
}
