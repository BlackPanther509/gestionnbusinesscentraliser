import { headers } from "next/headers";
import { db } from "./db";

const WINDOW = 15 * 60_000;
const MAX_PER_EMAIL = 5;
const MAX_PER_IP = 20;

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "inconnue").trim();
}

/** Anti force brute : 5 échecs par compte ou 20 par adresse IP en 15 min = blocage temporaire. */
export async function loginBlocked(email: string) {
  const ip = await clientIp();
  const since = new Date(Date.now() - WINDOW);
  const [byEmail, byIp] = await Promise.all([
    db.loginAttempt.count({ where: { key: `e:${email}`, ok: false, at: { gte: since } } }),
    db.loginAttempt.count({ where: { key: `ip:${ip}`, ok: false, at: { gte: since } } }),
  ]);
  return byEmail >= MAX_PER_EMAIL || byIp >= MAX_PER_IP;
}

export async function recordLogin(email: string, ok: boolean) {
  const ip = await clientIp();
  await db.loginAttempt.createMany({ data: [{ key: `e:${email}`, ok }, { key: `ip:${ip}`, ok }] });
  if (ok) await db.loginAttempt.deleteMany({ where: { key: `e:${email}`, ok: false } });
  // ménage : on ne garde que 24 h d'historique
  if (Math.random() < 0.05) await db.loginAttempt.deleteMany({ where: { at: { lt: new Date(Date.now() - 864e5) } } });
}
