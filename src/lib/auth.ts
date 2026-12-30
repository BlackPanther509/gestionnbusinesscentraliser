import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "./db";
import type { Role, User } from "@prisma/client";
import { canAccess, type SectionKey } from "./permissions";

const COOKIE = "pilotage_session";
const secret = () => {
  const s = process.env.AUTH_SECRET;
  if (!s && process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET manquant : configuration de sécurité incomplète.");
  return new TextEncoder().encode(s || "insecure-dev-secret-please-set-AUTH_SECRET");
};

export async function hashPassword(p: string) {
  return bcrypt.hash(p, 12);
}
export async function verifyPassword(p: string, h: string) {
  return bcrypt.compare(p, h);
}

export async function createSession(userId: string) {
  const u = await db.user.findUnique({ where: { id: userId }, select: { sessionVersion: true } });
  const token = await new SignJWT({ sub: userId, v: u?.sessionVersion ?? 0 })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 14,
  });
}

/** Mot de passe bon, code à 6 chiffres attendu : preuve valable 5 minutes, sans aucun accès au dashboard. */
const PENDING = "pilotage_etape2";
export async function startSecondStep(u: { id: string; sessionVersion: number }) {
  const token = await new SignJWT({ sub: u.id, v: u.sessionVersion, use: "code" }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("5m").sign(secret());
  (await cookies()).set(PENDING, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/login", maxAge: 300 });
}
export async function secondStepUser() {
  const token = (await cookies()).get(PENDING)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (payload.use !== "code") return null;
    const u = await db.user.findUnique({ where: { id: payload.sub as string } });
    return u && u.active && u.sessionVersion === Number(payload.v) ? u : null;
  } catch { return null; }
}
export async function endSecondStep() {
  (await cookies()).set(PENDING, "", { path: "/login", maxAge: 0 });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export async function verifyToken(token?: string) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (payload.use) return null; // jeton d'étape (code à 6 chiffres) : jamais une session
    return { id: payload.sub as string, v: Number(payload.v ?? 0) };
  } catch {
    return null;
  }
}

export async function currentUser(): Promise<User | null> {
  const t = await verifyToken((await cookies()).get(COOKIE)?.value);
  if (!t) return null;
  const u = await db.user.findUnique({ where: { id: t.id } });
  // compte désactivé, mot de passe changé ou « déconnecter tous les appareils » : la session ne vaut plus rien
  return u && u.active && u.sessionVersion === t.v ? u : null;
}

/** Révoque toutes les sessions ouvertes d'un membre (tous ses appareils). */
export async function revokeSessions(userId: string) {
  await db.user.update({ where: { id: userId }, data: { sessionVersion: { increment: 1 } } });
}

export async function requireUser(roles?: Role[]): Promise<User> {
  const u = await currentUser();
  if (!u) redirect("/login");
  if (roles && u.role !== "ADMIN" && !roles.includes(u.role)) redirect("/");
  return u;
}

export const SESSION_COOKIE = COOKIE;

/** Le propriétaire = le premier administrateur créé (celui qui a fait la configuration initiale). */
export async function ownerId(): Promise<string | null> {
  const o = await db.user.findFirst({ where: { role: "ADMIN" }, orderBy: { createdAt: "asc" }, select: { id: true } });
  return o?.id ?? null;
}

export async function isOwner(u: { id: string }) {
  return (await ownerId()) === u.id;
}

/** Seul le propriétaire gère l'équipe et les accès. */
export async function requireOwner(): Promise<User> {
  const u = await requireUser(["ADMIN"]);
  if (!(await isOwner(u))) throw new Error("Seul le propriétaire du compte peut gérer l'équipe et les accès.");
  return u;
}

/** Membre connecté ET autorisé sur cette section (vérifié aussi dans chaque action serveur). */
export async function requireSection(section: SectionKey): Promise<User> {
  const u = await requireUser();
  if (!canAccess(u, section, await isOwner(u))) throw new Error("Tu n'as pas accès à cette section. Demande l'accès au propriétaire du compte.");
  return u;
}
