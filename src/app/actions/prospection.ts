"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireSection } from "@/lib/auth";
import { recordMessage, sendUnipileMessage, syncUnipile } from "@/lib/integrations/unipile";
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

export async function deleteLead(id: string) {
  await requireSection("prospection");
  await db.lead.delete({ where: { id } });
  redirect("/prospection/pipeline");
}

/** Envoi d'un message : via Unipile si la conversation est connectée, sinon simple journalisation. */
export async function sendMessage(fd: FormData) {
  const me = await requireSection("prospection");
  const lead = await db.lead.findUniqueOrThrow({ where: { id: s(fd, "leadId") } });
  const text = s(fd, "text");
  const direction = s(fd, "direction") || "OUT";
  if (!text) return;
  try {
    if (direction === "OUT" && lead.externalChatId && (await getConfig("UNIPILE_API_KEY")) && fd.get("logOnly") === null) {
      const r = await sendUnipileMessage(lead.externalChatId, text);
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
  try {
    const { unipileAccounts } = await import("@/lib/integrations/unipile");
    const accs = await unipileAccounts();
    if (!accs.length) throw new Error("Aucun compte Instagram/LinkedIn n'est connecté dans Unipile : dashboard.unipile.com → Accounts → Connect account.");
    await runAgent("synchro-messagerie", async () => { n = await syncUnipile(); return `${n} messages · comptes : ${accs.map((a) => a.type).join(", ")}`; });
  }
  catch (e) { redirect(`/prospection/inbox?error=${encodeURIComponent(msg(e))}`); }
  revalidatePath("/prospection/inbox");
  redirect(`/prospection/inbox?notice=${encodeURIComponent(`${n} messages importés. Les nouveaux messages arrivent maintenant en temps réel.`)}`);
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
