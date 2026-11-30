import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Chiffrement des clés API au repos (AES-256-GCM). La clé de chiffrement dérive de
 * AUTH_SECRET, qui vit uniquement dans les variables d'environnement de l'hébergeur :
 * une copie de la base de données seule ne suffit pas pour lire tes clés.
 */
const PREFIX = "enc:v1:";
const key = () => createHash("sha256").update(`pilotage-secrets:${process.env.AUTH_SECRET || "insecure-dev-secret-please-set-AUTH_SECRET"}`).digest();

export const isEncrypted = (v: string) => v.startsWith(PREFIX);

export function encrypt(plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return PREFIX + Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url");
}

export function decrypt(v: string): string | null {
  if (!isEncrypted(v)) return v;
  try {
    const raw = Buffer.from(v.slice(PREFIX.length), "base64url");
    const d = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
  } catch {
    return null; // AUTH_SECRET changé : la clé doit être ressaisie
  }
}
