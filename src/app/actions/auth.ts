"use server";
import { createHash } from "node:crypto";
import { homeOf } from "@/lib/permissions";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { db } from "@/lib/db";
import { createSession, destroySession, endSecondStep, hashPassword, secondStepUser, startSecondStep, verifyPassword } from "@/lib/auth";
import { clientIp, loginBlocked, recordLogin, tooMany } from "@/lib/throttle";
import { checkSecondFactor } from "@/lib/totp";
import type { User } from "@prisma/client";

type State = { error?: string; code?: boolean } | null;
// comparaison à blanc quand l'email n'existe pas : le temps de réponse ne révèle rien
const NOBODY = hashPassword("aucun-compte-ici");

/** Prévient le membre quand son compte s'ouvre depuis un appareil jamais vu. */
async function enter(u: User) {
  const h = await headers(), ip = await clientIp();
  const ua = h.get("user-agent") || "appareil inconnu", country = h.get("x-vercel-ip-country") || "";
  const device = `${/iphone|ipad/i.test(ua) ? "iPhone ou iPad" : /android/i.test(ua) ? "Android" : /mac/i.test(ua) ? "Mac" : /windows/i.test(ua) ? "Windows" : "Autre appareil"}${/edg/i.test(ua) ? " · Edge" : /chrome|crios/i.test(ua) ? " · Chrome" : /firefox|fxios/i.test(ua) ? " · Firefox" : /safari/i.test(ua) ? " · Safari" : ""}`;
  // système, navigateur et pays : une simple mise à jour de Chrome ne déclenche pas d'alerte
  const print = createHash("sha256").update(`${device}|${country}`).digest("hex").slice(0, 24);
  await createSession(u.id);
  if (u.knownDevices.includes(print)) return;
  await db.user.update({ where: { id: u.id }, data: { knownDevices: [print, ...u.knownDevices].slice(0, 20) } });
  if (!u.knownDevices.length) return; // tout premier appareil enregistré
  after(async () => {
    const { notify } = await import("@/lib/notify");
    const body = `${device}${country ? ` · ${country}` : ""} · IP ${ip}. Si ce n'est pas toi : Réglages → Mon profil → Déconnecter tous les appareils, puis change ton mot de passe.`;
    await notify({ kind: "SECURITY", title: "Nouvelle connexion à ton dashboard", body, href: "/reglages?tab=profil", to: [u.id] }).catch(() => {});
    const { sendEmail, emailLayout } = await import("@/lib/email");
    await sendEmail(u.email, "Nouvelle connexion à ton dashboard", emailLayout("Nouvelle connexion", body.replace(/[<>&]/g, ""))).catch(() => {});
  });
}

export async function login(_: unknown, fd: FormData): Promise<State> {
  const email = String(fd.get("email") || "").toLowerCase().trim().slice(0, 200);
  if (await loginBlocked(email)) return { error: "Trop de tentatives. Réessaie dans 15 minutes." };
  const user = await db.user.findUnique({ where: { email } });
  const match = await verifyPassword(String(fd.get("password") || "").slice(0, 200), user?.passwordHash || (await NOBODY));
  const ok = !!user && match && user.active && !user.inviteToken;
  await recordLogin(email, ok);
  if (!ok || !user) return { error: "Email ou mot de passe incorrect" };
  if (user.totpEnabledAt) { await startSecondStep(user); return { code: true }; }
  await enter(user);
  redirect(homeOf(user));
}

/** Deuxième étape : le code à 6 chiffres, ou un code de secours. */
export async function loginCode(_: unknown, fd: FormData): Promise<State> {
  const user = await secondStepUser();
  if (!user) return { error: "Délai dépassé : reviens au début et retape ton mot de passe." };
  if (await tooMany(`code:${user.id}`, 6)) return { error: "Trop de codes essayés. Réessaie dans 15 minutes." };
  if (!(await checkSecondFactor(user, String(fd.get("code") || "").slice(0, 40)))) return { error: "Code incorrect ou déjà utilisé" };
  await endSecondStep();
  await enter(user);
  redirect(homeOf(user));
}

export async function setupAdmin(_: unknown, fd: FormData) {
  if ((await db.user.count()) > 0) return { error: "Le compte administrateur existe déjà." };
  const password = String(fd.get("password") || "");
  if (password.length < 10) return { error: "Mot de passe : 10 caractères minimum" };
  const user = await db.user.create({
    data: { name: String(fd.get("name")), email: String(fd.get("email")).toLowerCase().trim(), passwordHash: await hashPassword(password), role: "ADMIN" },
  });
  const company = String(fd.get("company") || "").trim();
  if (company) await db.setting.upsert({ where: { key: "COMPANY_NAME" }, create: { key: "COMPANY_NAME", value: company }, update: { value: company } });
  await createSession(user.id);
  redirect("/reglages?welcome=1");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
