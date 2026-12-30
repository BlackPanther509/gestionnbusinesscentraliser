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

/** Limite générique : vrai si l'action dépasse `max` essais pour cette clé en 15 minutes. Compte l'essai en cours. */
export async function tooMany(key: string, max: number) {
  const k = `x:${key}`.slice(0, 180);
  const n = await db.loginAttempt.count({ where: { key: k, at: { gte: new Date(Date.now() - WINDOW) } } });
  if (n >= max) return true;
  await db.loginAttempt.create({ data: { key: k, ok: false } });
  return false;
}
export const tooManyByIp = async (action: string, max: number) => tooMany(`${action}:${await clientIp()}`, max);
