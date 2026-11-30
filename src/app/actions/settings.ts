"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, hashPassword } from "@/lib/auth";
import { setConfig, INTEGRATIONS } from "@/lib/config";
import { runAgent, runCompetitorWatch, generateContentIdeas, scheduleFollowUps, categorizeTransactions } from "@/lib/agents";
import { syncAllSocial } from "@/lib/integrations/social";
import { s, n, msg } from "./_h";
import type { Role } from "@prisma/client";

const GENERAL = ["MONTHLY_GOAL", "COMPANY_NAME", "BUSINESS_NICHE", "FOLLOWUP_DAYS", "AUTO_IDEAS", "CRON_SECRET"];

export async function saveSettings(fd: FormData) {
  await requireUser(["ADMIN"]);
  const allowed = new Set<string>([...GENERAL, ...INTEGRATIONS.flatMap((g) => g.keys.map((k) => k.key as string))]);
  for (const [k, v] of fd.entries()) {
    if (!allowed.has(k) || typeof v !== "string") continue;
    if (v === "••••••••") continue; // valeur masquée non modifiée
    if (fd.get(`__clear_${k}`)) { await setConfig(k, ""); continue; }
    if (v.trim() !== "" || GENERAL.includes(k)) await setConfig(k, v.trim());
  }
  redirect(`/reglages?tab=${s(fd, "__tab") || "general"}&notice=Enregistré`);
}

export async function saveUser(fd: FormData) {
  await requireUser(["ADMIN"]);
  const id = s(fd, "id");
  const data = { name: s(fd, "name"), email: s(fd, "email").toLowerCase(), role: s(fd, "role") as Role, setterRate: n(fd, "setterRate"), closerRate: n(fd, "closerRate"), active: fd.get("active") !== null || !id };
  const pw = s(fd, "password");
  if (id) await db.user.update({ where: { id }, data: { ...data, ...(pw ? { passwordHash: await hashPassword(pw) } : {}) } });
  else {
    if (pw.length < 8) redirect("/reglages?tab=equipe&error=Mot+de+passe+%3A+8+caract%C3%A8res+minimum");
    await db.user.create({ data: { ...data, passwordHash: await hashPassword(pw) } });
  }
  redirect("/reglages?tab=equipe&notice=Équipe+mise+à+jour");
}

export async function saveOffer(fd: FormData) {
  await requireUser(["ADMIN"]);
  const id = s(fd, "id");
  const data = { name: s(fd, "name"), price: n(fd, "price"), durationDays: n(fd, "durationDays", 90), hoursIncluded: n(fd, "hoursIncluded"), description: s(fd, "description"), contractTemplate: s(fd, "contractTemplate"), active: fd.get("active") !== null || !id };
  if (id) await db.offer.update({ where: { id }, data }); else await db.offer.create({ data });
  redirect("/reglages?tab=offres&notice=Offre+enregistrée");
}

const JOBS: Record<string, () => Promise<unknown>> = {
  "veille-concurrentielle": runCompetitorWatch,
  "idees-contenu": () => generateContentIdeas(5),
  "relances-prospection": scheduleFollowUps,
  "categorisation-compta": categorizeTransactions,
  "synchro-reseaux": syncAllSocial,
};

export async function runJob(name: string) {
  await requireUser(["ADMIN"]);
  try { await runAgent(name, JOBS[name]); } catch (e) { redirect(`/reglages?tab=agents&error=${encodeURIComponent(msg(e))}`); }
  revalidatePath("/reglages");
}
