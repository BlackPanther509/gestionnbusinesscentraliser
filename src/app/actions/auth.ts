"use server";
import { homeOf } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { loginBlocked, recordLogin } from "@/lib/throttle";

export async function login(_: unknown, fd: FormData) {
  const email = String(fd.get("email") || "").toLowerCase().trim().slice(0, 200);
  if (await loginBlocked(email)) return { error: "Trop de tentatives. Réessaie dans 15 minutes." };
  const user = await db.user.findUnique({ where: { email } });
  const ok = !!user && user.active && !user.inviteToken && (await verifyPassword(String(fd.get("password") || "").slice(0, 200), user.passwordHash));
  await recordLogin(email, ok);
  if (!ok || !user) return { error: "Email ou mot de passe incorrect" };
  await createSession(user.id);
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
