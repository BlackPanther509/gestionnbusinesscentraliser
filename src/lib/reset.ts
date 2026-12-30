import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";
import { appUrl } from "./config";
import { emailLayout, sendEmail } from "./email";

export const RESET_MINUTES = 30;
export const tokenHash = (t: string) => createHash("sha256").update(t).digest("hex");

/** Envoie un lien à usage unique. La base ne garde que son empreinte ; un nouveau lien annule le précédent. */
export async function sendResetLink(u: { id: string; email: string }): Promise<{ ok: boolean; error?: string }> {
  const token = randomBytes(32).toString("base64url");
  await db.user.update({ where: { id: u.id }, data: { resetHash: tokenHash(token), resetExpires: new Date(Date.now() + RESET_MINUTES * 60_000) } });
  return sendEmail(u.email, "Changer ton mot de passe", emailLayout(
    "Choisis ton nouveau mot de passe",
    `Clique sur le bouton pour changer le mot de passe de ton dashboard. Le lien marche une seule fois, pendant ${RESET_MINUTES} minutes.<br><br>Tu n'as rien demandé ? Ignore cet email : ton mot de passe ne change pas. Ne transfère ce lien à personne.`,
    { label: "Changer mon mot de passe", url: `${appUrl()}/mot-de-passe/${token}` },
  )).catch(() => ({ ok: false, error: "le service d'email ne répond pas. Réessaie dans quelques minutes." }));
}

export async function sendPasswordChanged(email: string) {
  await sendEmail(email, "Ton mot de passe a été changé", emailLayout(
    "Mot de passe changé",
    "Le mot de passe de ton dashboard vient d'être changé et tous tes appareils sont déconnectés.<br><br>Ce n'est pas toi ? Change tout de suite le mot de passe de ta boîte mail, puis celui du dashboard.",
    { label: "Ce n'est pas moi", url: `${appUrl()}/mot-de-passe` },
  )).catch(() => {});
}
