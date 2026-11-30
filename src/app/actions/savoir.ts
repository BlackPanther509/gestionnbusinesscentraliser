"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, requireSection } from "@/lib/auth";
import { startOfDay } from "@/lib/utils";
import { s, so, n, d } from "./_h";

export async function saveDoc(fd: FormData) {
  await requireSection("savoir");
  const id = s(fd, "id");
  const mediaUrl = s(fd, "mediaUrl");
  if (mediaUrl && !/^https?:\/\//i.test(mediaUrl)) redirect(`/savoir?new=1&error=${encodeURIComponent("Le lien doit commencer par https://")}`);
  const kind = ["doc", "video", "file"].includes(s(fd, "kind")) ? s(fd, "kind") : mediaUrl ? "video" : "doc";
  const data = { folder: s(fd, "folder") || "Général", title: s(fd, "title"), content: s(fd, "content"), kind, mediaUrl: mediaUrl || null, position: n(fd, "position"), tags: s(fd, "tags").split(",").map((t) => t.trim()).filter(Boolean) };
  const doc = id ? await db.knowledgeDoc.update({ where: { id }, data }) : await db.knowledgeDoc.create({ data });
  redirect(`/savoir?doc=${doc.id}`);
}
export async function deleteDoc(id: string) {
  await requireSection("savoir");
  await db.knowledgeDoc.delete({ where: { id } });
  redirect("/savoir");
}

export async function saveTask(fd: FormData) {
  const me = await requireUser();
  const clientId = so(fd, "clientId");
  await db.task.create({ data: { title: s(fd, "title"), description: s(fd, "description"), dueDate: d(fd, "dueDate"), priority: n(fd, "priority", 2), assigneeId: so(fd, "assigneeId") ?? me.id, clientId } });
  revalidatePath("/perso");
  if (clientId) revalidatePath(`/delivery/${clientId}`);
}
export async function setTaskStatus(id: string, status: string) {
  await requireUser();
  const t = await db.task.update({ where: { id }, data: { status, doneAt: status === "DONE" ? new Date() : null } });
  revalidatePath("/perso");
  if (t.clientId) revalidatePath(`/delivery/${t.clientId}`);
}
export async function deleteTask(id: string) {
  await requireUser();
  const t = await db.task.delete({ where: { id } });
  revalidatePath("/perso");
  if (t.clientId) revalidatePath(`/delivery/${t.clientId}`);
}

export async function addHabit(fd: FormData) {
  const me = await requireUser();
  await db.habit.create({ data: { userId: me.id, name: s(fd, "name") } });
  revalidatePath("/perso");
}
export async function toggleHabit(habitId: string, dateIso?: string) {
  const me = await requireUser();
  const h = await db.habit.findUniqueOrThrow({ where: { id: habitId } });
  if (h.userId !== me.id) return;
  const date = startOfDay(dateIso ? new Date(dateIso) : new Date());
  const ex = await db.habitLog.findUnique({ where: { habitId_date: { habitId, date } } });
  if (ex) await db.habitLog.delete({ where: { id: ex.id } }); else await db.habitLog.create({ data: { habitId, date } });
  revalidatePath("/perso");
}
export async function deleteHabit(id: string) {
  const me = await requireUser();
  await db.habit.deleteMany({ where: { id, userId: me.id } });
  revalidatePath("/perso");
}


export async function askJarvis(history: { role: "user" | "assistant"; content: string }[]) {
  await requireSection("jarvis");
  try {
    const { jarvisChat } = await import("@/lib/jarvis");
    const r = await jarvisChat(history.slice(-20));
    return { ok: true as const, text: r.text, used: r.used };
  } catch (e) { const { aiError } = await import("@/lib/ai"); return { ok: false as const, error: aiError(e) }; }
}
