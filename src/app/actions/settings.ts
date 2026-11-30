"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { randomBytes } from "node:crypto";
import { requireUser, requireOwner, hashPassword } from "@/lib/auth";
import { sendEmail, emailLayout } from "@/lib/email";
import { SECTIONS } from "@/lib/permissions";
import { setConfig, INTEGRATIONS, appUrl } from "@/lib/config";
import { runAgent, runCompetitorWatch, generateContentIdeas, scheduleFollowUps, categorizeTransactions } from "@/lib/agents";
import { syncAllSocial } from "@/lib/integrations/social";
import { sendStaleLeadAlerts } from "@/lib/alerts";
import { syncMetaAds } from "@/lib/integrations/ads";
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

/** Profil de l'utilisateur connecté : photo, nom, mot de passe. Accessible à tous les membres. */
export async function saveProfile(fd: FormData) {
  const me = await requireUser();
  const avatar = s(fd, "avatar");
  const data: { name?: string; avatarUrl?: string | null; passwordHash?: string } = {};
  if (s(fd, "name")) data.name = s(fd, "name");
  if (avatar === "__remove") data.avatarUrl = null;
  else if (avatar) {
    if (!/^data:image\/(jpeg|png|webp);base64,/.test(avatar) || avatar.length > 400_000) redirect("/reglages?tab=profil&error=Image+invalide+ou+trop+lourde");
    data.avatarUrl = avatar;
  }
  const pw = s(fd, "password");
  if (pw) {
    if (pw.length < 8) redirect("/reglages?tab=profil&error=Mot+de+passe+%3A+8+caract%C3%A8res+minimum");
    data.passwordHash = await hashPassword(pw);
  }
  await db.user.update({ where: { id: me.id }, data });
  redirect("/reglages?tab=profil&notice=Profil+enregistré");
}

function sectionsFrom(fd: FormData): string[] {
  const keys = new Set<string>(SECTIONS.map((x) => x.key));
  return fd.getAll("sections").map(String).filter((k) => keys.has(k));
}

async function sendInvite(userId: string) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  const company = (await db.setting.findUnique({ where: { key: "COMPANY_NAME" } }))?.value || "notre espace";
  const link = `${appUrl()}/invitation/${u.inviteToken}`;
  const r = await sendEmail(u.email, `Invitation à rejoindre ${company}`, emailLayout(
    `Bienvenue dans l'équipe, ${u.name.split(" ")[0]}`,
    `Tu es invité(e) à rejoindre l'espace de pilotage de <b>${company}</b>. Clique sur le bouton pour choisir ton mot de passe et activer ton accès. Ce lien est personnel.`,
    { label: "Activer mon accès", url: link },
  ));
  return { ...r, link };
}

/** Invitation d'un membre : seul le propriétaire peut le faire. */
export async function inviteMember(fd: FormData) {
  await requireOwner();
  const email = s(fd, "email").toLowerCase();
  if (await db.user.findUnique({ where: { email } })) redirect("/reglages?tab=equipe&error=Cet+email+a+d%C3%A9j%C3%A0+un+compte");
  const role = s(fd, "role") as Role;
  const u = await db.user.create({
    data: {
      name: s(fd, "name"), email, role, setterRate: n(fd, "setterRate"), closerRate: n(fd, "closerRate"),
      permissions: role === "ADMIN" ? [] : sectionsFrom(fd),
      passwordHash: await hashPassword(randomBytes(24).toString("hex")), inviteToken: randomBytes(24).toString("hex"), invitedAt: new Date(),
    },
  });
  const r = await sendInvite(u.id);
  const note = r.ok ? `Invitation envoyée à ${email}` : `Membre créé, mais l'email n'est pas parti (${r.error}). Copie le lien d'invitation affiché dans sa fiche.`;
  redirect(`/reglages?tab=equipe&${r.ok ? "notice" : "error"}=${encodeURIComponent(note)}`);
}

export async function resendInvite(id: string) {
  await requireOwner();
  const u = await db.user.findUniqueOrThrow({ where: { id } });
  if (!u.inviteToken) await db.user.update({ where: { id }, data: { inviteToken: randomBytes(24).toString("hex"), invitedAt: new Date() } });
  const r = await sendInvite(id);
  redirect(`/reglages?tab=equipe&${r.ok ? "notice" : "error"}=${encodeURIComponent(r.ok ? "Invitation renvoyée" : `Email non envoyé (${r.error}) — copie le lien dans sa fiche`)}`);
}

/** Rôle, taux de commission, sections autorisées, activation : propriétaire uniquement. */
export async function updateMember(fd: FormData) {
  const owner = await requireOwner();
  const id = s(fd, "id");
  const role = s(fd, "role") as Role;
  if (id === owner.id && role !== "ADMIN") redirect("/reglages?tab=equipe&error=Le+propri%C3%A9taire+reste+administrateur");
  await db.user.update({
    where: { id },
    data: {
      name: s(fd, "name"), role, setterRate: n(fd, "setterRate"), closerRate: n(fd, "closerRate"),
      permissions: role === "ADMIN" ? [] : sectionsFrom(fd), active: id === owner.id ? true : fd.get("active") !== null,
    },
  });
  redirect("/reglages?tab=equipe&notice=Accès+mis+à+jour");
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
  "alerte-leads-24h": sendStaleLeadAlerts,
  "synchro-ads": () => syncMetaAds(30),
};

export async function runJob(name: string) {
  await requireUser(["ADMIN"]);
  try { await runAgent(name, JOBS[name]); } catch (e) { redirect(`/reglages?tab=agents&error=${encodeURIComponent(msg(e))}`); }
  revalidatePath("/reglages");
}
