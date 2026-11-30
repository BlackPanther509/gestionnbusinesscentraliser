"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";

export async function login(_: unknown, fd: FormData) {
  const email = String(fd.get("email") || "").toLowerCase().trim();
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !user.active || !(await verifyPassword(String(fd.get("password") || ""), user.passwordHash))) return { error: "Email ou mot de passe incorrect" };
  await createSession(user.id);
  redirect("/");
}

export async function setupAdmin(_: unknown, fd: FormData) {
  if ((await db.user.count()) > 0) return { error: "Le compte administrateur existe déjà." };
  const password = String(fd.get("password") || "");
  if (password.length < 8) return { error: "Mot de passe : 8 caractères minimum" };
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
