"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, requireSection } from "@/lib/auth";
import { sendOnboardingEmail, DEFAULT_MILESTONES } from "@/lib/business";
import { s, so, n, d, b } from "./_h";
import type { ClientStatus } from "@prisma/client";

const rv = (id: string) => { revalidatePath(`/delivery/${id}`); revalidatePath("/delivery"); };

export async function createClient(fd: FormData) {
  await requireSection("delivery");
  const offer = so(fd, "offerId") ? await db.offer.findUnique({ where: { id: s(fd, "offerId") } }) : null;
  const start = d(fd, "startDate") || new Date();
  const c = await db.client.create({
    data: {
      name: s(fd, "name"), email: s(fd, "email"), company: so(fd, "company"), offerId: offer?.id, ownerId: so(fd, "ownerId"), startDate: start,
      endDate: offer ? new Date(start.getTime() + offer.durationDays * 864e5) : null, hoursIncluded: offer?.hoursIncluded ?? n(fd, "hoursIncluded"),
      status: "ACTIVE", stage: "Onboarding", milestones: { create: DEFAULT_MILESTONES.map((title, order) => ({ title, order })) },
    },
  });
  redirect(`/delivery/${c.id}`);
}

export async function updateClient(fd: FormData) {
  await requireSection("delivery");
  const id = s(fd, "id");
  await db.client.update({
    where: { id },
    data: {
      name: s(fd, "name"), email: s(fd, "email"), phone: so(fd, "phone"), company: so(fd, "company"), status: s(fd, "status") as ClientStatus,
      stage: s(fd, "stage"), ownerId: so(fd, "ownerId"), offerId: so(fd, "offerId"), startDate: d(fd, "startDate") ?? undefined, endDate: d(fd, "endDate"),
      hoursIncluded: n(fd, "hoursIncluded"), objectives: s(fd, "objectives"),
    },
  });
  rv(id);
}

export async function setStage(id: string, stage: string) {
  await requireSection("delivery");
  await db.client.update({ where: { id }, data: { stage } });
  revalidatePath("/delivery");
}

export async function deleteClient(id: string) {
  await requireSection("delivery"); await requireUser(["ADMIN"]);
  await db.client.delete({ where: { id } });
  redirect("/delivery");
}

export async function addSession(fd: FormData) {
  const me = await requireSection("delivery");
  const clientId = s(fd, "clientId");
  await db.coachingSession.create({
    data: { clientId, userId: me.id, title: s(fd, "title") || "Séance", date: d(fd, "date") || new Date(), durationMin: n(fd, "durationMin", 60), notes: s(fd, "notes"), visibleToClient: b(fd, "visible") },
  });
  rv(clientId);
}
export async function deleteSession(id: string) {
  await requireSection("delivery");
  const x = await db.coachingSession.delete({ where: { id } });
  rv(x.clientId);
}

export async function addMilestone(fd: FormData) {
  await requireSection("delivery");
  const clientId = s(fd, "clientId");
  const count = await db.milestone.count({ where: { clientId } });
  await db.milestone.create({ data: { clientId, title: s(fd, "title"), order: count, dueDate: d(fd, "dueDate") } });
  rv(clientId);
}
export async function toggleMilestone(id: string) {
  await requireSection("delivery");
  const m = await db.milestone.findUniqueOrThrow({ where: { id } });
  await db.milestone.update({ where: { id }, data: { done: !m.done, doneAt: m.done ? null : new Date() } });
  rv(m.clientId);
}
export async function deleteMilestone(id: string) {
  await requireSection("delivery");
  const m = await db.milestone.delete({ where: { id } });
  rv(m.clientId);
}

export async function answerRequest(fd: FormData) {
  await requireSection("delivery");
  const r = await db.clientRequest.update({ where: { id: s(fd, "id") }, data: { response: so(fd, "response"), status: "DONE" } });
  rv(r.clientId);
}

export async function addDocument(fd: FormData) {
  await requireSection("delivery");
  const clientId = s(fd, "clientId");
  await db.clientDocument.create({ data: { clientId, title: s(fd, "title"), url: s(fd, "url") } });
  rv(clientId);
}
export async function deleteDocument(id: string) {
  await requireSection("delivery");
  const x = await db.clientDocument.delete({ where: { id } });
  rv(x.clientId);
}

export async function resendOnboarding(id: string) {
  await requireSection("delivery");
  const r = await sendOnboardingEmail(id);
  redirect(`/delivery/${id}?notice=${encodeURIComponent(r.ok ? "Email de bienvenue envoyé ✔" : `Échec d'envoi : ${r.error}`)}`);
}
