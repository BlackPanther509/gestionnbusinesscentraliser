import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "./db";
import type { Role, User } from "@prisma/client";
import { canAccess, type SectionKey } from "./permissions";

const COOKIE = "pilotage_session";
const secret = () => new TextEncoder().encode(process.env.AUTH_SECRET || "insecure-dev-secret-please-set-AUTH_SECRET");

export async function hashPassword(p: string) {
  return bcrypt.hash(p, 10);
}
export async function verifyPassword(p: string, h: string) {
  return bcrypt.compare(p, h);
}

export async function createSession(userId: string) {
  const token = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export async function verifyToken(token?: string) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload.sub as string;
  } catch {
    return null;
  }
}

export async function currentUser(): Promise<User | null> {
  const id = await verifyToken((await cookies()).get(COOKIE)?.value);
  if (!id) return null;
  const u = await db.user.findUnique({ where: { id } });
  return u && u.active ? u : null;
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
  if (!canAccess(u, section)) throw new Error("Tu n'as pas accès à cette section. Demande l'accès au propriétaire du compte.");
  return u;
}
