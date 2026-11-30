import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "./db";
import type { Role, User } from "@prisma/client";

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
