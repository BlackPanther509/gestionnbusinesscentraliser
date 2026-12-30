import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { db } from "./db";
import { decrypt } from "./crypto";

/** Double authentification standard (TOTP, RFC 6238) : Google Authenticator, Apple Mots de passe, 1Password… */
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const STEP = 30;

export function newSecret() {
  let bits = 0, value = 0, out = "";
  for (const b of randomBytes(20)) {
    value = (value << 8) | b; bits += 8;
    while (bits >= 5) { out += ALPHABET[(value >>> (bits - 5)) & 31]; bits -= 5; }
    value &= (1 << bits) - 1;
  }
  return out;
}

function decode(secret: string) {
  let bits = 0, value = 0;
  const out: number[] = [];
  for (const c of secret) {
    const i = ALPHABET.indexOf(c);
    if (i < 0) continue;
    value = (value << 5) | i; bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
    value &= (1 << bits) - 1;
  }
  return Buffer.from(out);
}

export function codeAt(secret: string, step: number) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", decode(secret)).update(msg).digest();
  const o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

export const same = (a: string, b: string) => {
  const x = createHash("sha256").update(a).digest(), y = createHash("sha256").update(b).digest();
  return timingSafeEqual(x, y);
};

/** Numéro de période du code s'il est bon (une période de marge pour les horloges décalées), sinon 0. */
export function matchStep(secret: string, code: string, after = 0, now = Date.now()) {
  if (!/^\d{6}$/.test(code)) return 0;
  const cur = Math.floor(now / 1000 / STEP);
  for (const s of [cur, cur - 1, cur + 1]) if (s > after && same(codeAt(secret, s), code)) return s;
  return 0;
}

const clean = (c: string) => c.toUpperCase().replace(/[^A-Z2-9]/g, "");
export const hashBackup = (c: string) => createHash("sha256").update(`secours:${clean(c)}`).digest("hex");
/** 8 codes de 10 caractères : 50 bits de hasard chacun. */
export const newBackupCodes = () => Array.from({ length: 8 }, () => { const s = newSecret().slice(0, 10); return `${s.slice(0, 5)}-${s.slice(5)}`; });

/** Vérifie un code de l'application, ou un code de secours. Chacun ne sert qu'une fois. */
export async function checkSecondFactor(u: { id: string; totpSecret: string | null; totpLastStep: number; backupCodes: string[] }, input: string) {
  const code = input.trim().replace(/\s/g, "");
  const secret = u.totpSecret ? decrypt(u.totpSecret) : null;
  const step = secret ? matchStep(secret, code, u.totpLastStep) : 0;
  if (step) return (await db.user.updateMany({ where: { id: u.id, totpLastStep: { lt: step } }, data: { totpLastStep: step } })).count === 1;
  if (clean(code).length !== 10) return false;
  const h = hashBackup(code);
  return (await db.user.updateMany({ where: { id: u.id, backupCodes: { has: h } }, data: { backupCodes: u.backupCodes.filter((x) => x !== h) } })).count === 1;
}
