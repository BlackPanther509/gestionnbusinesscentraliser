"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { randomBytes } from "node:crypto";
import QRCode from "qrcode";
import { decrypt, encrypt } from "@/lib/crypto";
import { checkSecondFactor, hashBackup, matchStep, newBackupCodes, newSecret } from "@/lib/totp";
import { tooMany } from "@/lib/throttle";
import { requireUser, requireOwner, isOwner, hashPassword, verifyPassword, revokeSessions, createSession } from "@/lib/auth";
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

/** Déconnecte tous les appareils du membre connecté (en cas de doute sur un téléphone perdu, etc.). */
export async function logoutEverywhere() {
  const me = await requireUser();
  await revokeSessions(me.id);
  redirect("/login");
}

/** Format attendu de certaines clés : évite d'enregistrer une mauvaise valeur sans s'en rendre compte. */
const KEY_FORMAT: Record<string, [RegExp, string]> = {
  ANTHROPIC_API_KEY: [/^sk-ant-[\w-]{20,}$/, "La clé Claude doit commencer par sk-ant- (console.anthropic.com → API Keys)."],
  GROQ_API_KEY: [/^gsk_\w{20,}$/, "La clé Groq commence par gsk_ (console.groq.com → API Keys)."],
  STRIPE_SECRET_KEY: [/^(sk|rk)_(live|test)_\w{10,}$/, "La clé Stripe doit être une clé secrète sk_live_… ou restreinte rk_live_…."],
  STRIPE_WEBHOOK_SECRET: [/^whsec_\w+$/, "Le secret webhook Stripe commence par whsec_."],
  RESEND_API_KEY: [/^re_\w+$/, "La clé Resend commence par re_."],
  META_ADS_ACCOUNT_ID: [/^(act_)?\d{6,}([\s,;]+(act_)?\d{6,})*$/, "ID de compte publicitaire : chiffres (act_123…), plusieurs séparés par des virgules."],
  MERCURY_API_TOKEN: [/^(secret-token:)?mercury_(production|sandbox)_\S+$/, "Le jeton Mercury commence par secret-token:mercury_production_…"],
  GOOGLE_CLIENT_ID: [/^[\w-]+\.apps\.googleusercontent\.com$/, "L'ID client Google se termine par .apps.googleusercontent.com."],
  YOUTUBE_CHANNEL_ID: [/^UC[\w-]{20,}$/, "L'ID de chaîne YouTube commence par UC."],
  EMAIL_FROM: [/^([^<>@]+<)?[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}>?$/i, "Expéditeur : Nom <adresse@tondomaine.com>."],
};

export async function testIntegrations() {
  await requireOwner();
  const { runHealthChecks } = await import("@/lib/health");
  await runHealthChecks();
  redirect("/reglages?tab=integrations&notice=Connexions+testées");
}

export async function saveSettings(fd: FormData) {
  const me = await requireUser(["ADMIN"]);
  const owner = await isOwner(me);
  const allowed = new Set<string>([...GENERAL, ...INTEGRATIONS.flatMap((g) => g.keys.map((k) => k.key as string))]);
  const warnings: string[] = [];
  let saved = 0;
  for (const [k, raw] of fd.entries()) {
    if (!allowed.has(k) || typeof raw !== "string") continue;
    // les points de masquage collés devant une nouvelle clé sont retirés
    const v = raw.replace(/[•\u2022]/g, "").replace(/\s+/g, k === "EMAIL_FROM" || k === "COMPANY_NAME" || k === "BUSINESS_NICHE" ? " " : "").trim();
    if (raw.trim() === "••••••••" || (raw.includes("•") && !v)) continue; // valeur masquée non modifiée
    // seules les préférences générales sont modifiables par un autre admin : les clés API restent au propriétaire
    if (!owner && (!GENERAL.includes(k) || k === "CRON_SECRET")) continue;
    if (fd.get(`__clear_${k}`)) { await setConfig(k, ""); saved++; continue; }
    const fmt = KEY_FORMAT[k];
    // format inhabituel : on enregistre quand même et on prévient (le test de connexion tranchera)
    if (fmt && v && !fmt[0].test(v)) warnings.push(fmt[1]);
    if (v !== "" || GENERAL.includes(k)) { await setConfig(k, v); saved++; }
  }
  const tab = s(fd, "__tab") || "general";
  // les connexions sont re-testées aussitôt : Ona et les alertes reflètent la nouvelle clé
  if (tab === "integrations" && saved) { const { runHealthChecks } = await import("@/lib/health"); await runHealthChecks().catch(() => {}); }
  if (warnings.length) redirect(`/reglages?tab=${tab}&notice=${encodeURIComponent(`${saved} réglage(s) enregistré(s)`)}&error=${encodeURIComponent(`À vérifier : ${warnings.join(" ")} Clique sur « Tester toutes les connexions » pour savoir si la clé fonctionne.`)}`);
  redirect(`/reglages?tab=${tab}&notice=${encodeURIComponent(`${saved} réglage(s) enregistré(s)`)}`);
}

type Mfa = { error?: string; qr?: string; secret?: string; codes?: string[]; off?: boolean } | null;
/** Étape 1 : mot de passe, puis QR code à scanner. Rien n'est activé tant qu'un code n'est pas validé. */
export async function mfaStart(_: unknown, fd: FormData): Promise<Mfa> {
  const me = await requireUser();
  if (me.totpEnabledAt) return { error: "La double authentification est déjà activée." };
  if (await tooMany(`mdp:${me.id}`, 6)) return { error: "Trop d'essais. Réessaie dans 15 minutes." };
  if (!(await verifyPassword(s(fd, "current").slice(0, 200), me.passwordHash))) return { error: "Mot de passe incorrect" };
  const secret = newSecret();
  await db.user.update({ where: { id: me.id }, data: { totpSecret: encrypt(secret), totpLastStep: 0 } });
  const label = encodeURIComponent(`Tenacity Dashboard:${me.email}`);
  const qr = await QRCode.toDataURL(`otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent("Tenacity Dashboard")}`, { margin: 1, width: 220 });
  return { qr, secret };
}

/** Étape 2 : un premier code prouve que le téléphone est bien relié. Les codes de secours ne sont montrés qu'ici. */
export async function mfaConfirm(_: unknown, fd: FormData): Promise<Mfa> {
  const me = await requireUser();
  if (me.totpEnabledAt || !me.totpSecret) return { error: "Recommence depuis le début." };
  if (await tooMany(`code:${me.id}`, 6)) return { error: "Trop de codes essayés. Réessaie dans 15 minutes." };
  const secret = decrypt(me.totpSecret);
  const step = secret ? matchStep(secret, s(fd, "code").replace(/\s/g, "")) : 0;
  if (!step) return { error: "Code incorrect : vérifie l'heure de ton téléphone et réessaie." };
  const codes = newBackupCodes();
  await db.user.update({ where: { id: me.id }, data: { totpEnabledAt: new Date(), totpLastStep: step, backupCodes: codes.map(hashBackup) } });
  // les sessions ouvertes sans code ne valent plus rien, sauf celle-ci
  await revokeSessions(me.id); await createSession(me.id);
  return { codes };
}

export async function mfaDisable(_: unknown, fd: FormData): Promise<Mfa> {
  const me = await requireUser();
  if (!me.totpEnabledAt) return { off: true };
  if (await tooMany(`code:${me.id}`, 6)) return { error: "Trop d'essais. Réessaie dans 15 minutes." };
  if (!(await verifyPassword(s(fd, "current").slice(0, 200), me.passwordHash)) || !(await checkSecondFactor(me, s(fd, "code").slice(0, 40)))) return { error: "Mot de passe ou code incorrect" };
  await db.user.update({ where: { id: me.id }, data: { totpEnabledAt: null, totpSecret: null, backupCodes: [], totpLastStep: 0 } });
  return { off: true };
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
    if (pw.length < 10) redirect("/reglages?tab=profil&error=Mot+de+passe+%3A+10+caract%C3%A8res+minimum");
    if (await tooMany(`mdp:${me.id}`, 6)) redirect(`/reglages?tab=profil&error=${encodeURIComponent("Trop d'essais. Réessaie dans 15 minutes.")}`);
    if (!(await verifyPassword(s(fd, "current").slice(0, 200), me.passwordHash))) redirect(`/reglages?tab=profil&error=${encodeURIComponent("Mot de passe actuel incorrect : rien n'a été changé.")}`);
    data.passwordHash = await hashPassword(pw);
  }
  await db.user.update({ where: { id: me.id }, data });
  // nouveau mot de passe : tous les autres appareils sont déconnectés, celui-ci reste connecté
  if (data.passwordHash) { await revokeSessions(me.id); await createSession(me.id); }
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
  const existing = await db.user.findUnique({ where: { email } });
  if (existing?.active) redirect("/reglages?tab=equipe&error=Cet+email+a+d%C3%A9j%C3%A0+un+compte+actif");
  const role = s(fd, "role") as Role;
  const u = existing ? await db.user.update({
    // ancien membre retiré : on le réinvite avec un nouveau lien, il choisira un nouveau mot de passe
    where: { id: existing.id },
    data: {
      name: s(fd, "name") || existing.name, role, setterRate: n(fd, "setterRate"), closerRate: n(fd, "closerRate"), active: true, joinedAt: null,
      permissions: role === "ADMIN" ? [] : sectionsFrom(fd), sessionVersion: { increment: 1 },
      passwordHash: await hashPassword(randomBytes(24).toString("hex")), inviteToken: randomBytes(24).toString("hex"), invitedAt: new Date(),
    },
  }) : await db.user.create({
    data: {
      name: s(fd, "name"), email, role, setterRate: n(fd, "setterRate"), closerRate: n(fd, "closerRate"),
      permissions: role === "ADMIN" ? [] : sectionsFrom(fd),
      passwordHash: await hashPassword(randomBytes(24).toString("hex")), inviteToken: randomBytes(24).toString("hex"), invitedAt: new Date(),
    },
  });
  const r = await sendInvite(u.id);
  const note = r.ok ? `Invitation envoyée à ${email}` : `Membre créé ✔ L'email automatique n'est pas parti (${r.error}). Envoie-lui son lien d'invitation par WhatsApp, SMS ou depuis ta boîte mail avec les boutons de sa fiche ci-dessous.`;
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
      permissions: role === "ADMIN" ? [] : sectionsFrom(fd),
    },
  });
  redirect("/reglages?tab=equipe&notice=Accès+mis+à+jour");
}

/**
 * Retire tout accès à un membre, immédiatement : il est déconnecté de tous ses appareils,
 * son mot de passe et son lien d'invitation ne fonctionnent plus. Pour revenir, il faut
 * que le propriétaire le réinvite. Son historique (leads, ventes, commissions) est conservé.
 */
export async function revokeMember(id: string) {
  const owner = await requireOwner();
  if (id === owner.id) redirect("/reglages?tab=equipe&error=Tu+ne+peux+pas+retirer+ton+propre+acc%C3%A8s");
  await db.user.update({
    where: { id },
    data: { active: false, inviteToken: null, sessionVersion: { increment: 1 }, passwordHash: await hashPassword(randomBytes(32).toString("hex")) },
  });
  redirect("/reglages?tab=equipe&notice=Acc%C3%A8s+retir%C3%A9+%3A+le+membre+est+d%C3%A9connect%C3%A9+partout");
}

/** Supprime définitivement un compte. Ses leads, RDV et ventes restent (sans responsable) ; ses commissions et habitudes sont supprimées. */
export async function deleteMember(id: string) {
  const owner = await requireOwner();
  if (id === owner.id) redirect("/reglages?tab=equipe&error=Le+compte+propri%C3%A9taire+ne+peut+pas+%C3%AAtre+supprim%C3%A9");
  const u = await db.user.findUnique({ where: { id } });
  if (!u) redirect("/reglages?tab=equipe");
  await db.user.delete({ where: { id } });
  redirect(`/reglages?tab=equipe&notice=${encodeURIComponent(`Compte de ${u.name} supprimé définitivement`)}`);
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
