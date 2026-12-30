"use server";
import { homeOf } from "@/lib/permissions";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { hashPassword, createSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { s } from "./_h";
import { tooManyByIp } from "@/lib/throttle";
import type { Platform } from "@prisma/client";
import { adFromUtm } from "@/lib/integrations/ads";

type Field = { id: string; label: string; type: string; required: boolean };

/** Soumission d'un formulaire public (lead magnet) → réponse + lead créé/mis à jour. */
export async function submitForm(slug: string, _: unknown, fd: FormData) {
  const form = await db.form.findUnique({ where: { slug } });
  if (!form || !form.active) return { error: "Formulaire indisponible" };
  if (await tooManyByIp("formulaire", 15)) return { error: "Trop d'envois. Réessaie dans quelques minutes." };
  const fields = form.fields as Field[];
  const data: Record<string, string> = {};
  for (const f of fields) {
    const v = s(fd, f.id) || fd.getAll(f.id).map(String).join(", ");
    if (f.required && !v) return { error: `« ${f.label} » est requis` };
    data[f.label] = v.slice(0, 5000);
  }
  const email = fields.find((f) => f.type === "email") ? data[fields.find((f) => f.type === "email")!.label] : null;
  const nameField = fields.find((f) => /nom|name|prénom/i.test(f.label));
  const name = nameField ? data[nameField.label] : email || "Lead formulaire";
  const utm = { source: s(fd, "utm_source"), medium: s(fd, "utm_medium"), campaign: s(fd, "utm_campaign"), content: s(fd, "utm_content") };
  const ad = await adFromUtm(utm);
  const link = utm.campaign ? await db.trackingLink.findUnique({ where: { slug: utm.campaign } }) : null;
  const channels: Platform[] = ["INSTAGRAM", "LINKEDIN", "YOUTUBE", "TIKTOK", "FACEBOOK", "EMAIL", "WEBSITE", "OTHER"];
  const ch = (link?.source || (channels.includes(utm.source.toUpperCase() as Platform) ? utm.source.toUpperCase() : "WEBSITE")) as Platform;

  let lead = email ? await db.lead.findFirst({ where: { email: { equals: email, mode: "insensitive" } } }) : null;
  if (!lead) lead = await db.lead.create({ data: { name, email, channel: ch, medium: ad ? "ADS" : "FORM", adId: ad?.adId, adName: ad?.adName, campaignName: ad?.campaignName, trackingLinkId: link?.id, setterId: link?.ownerId, utm, notes: `Formulaire « ${form.title} »` } });
  await db.formSubmission.create({ data: { formId: form.id, data, email, name, leadId: lead.id, utm } });
  return { ok: true, thankYou: form.thankYou, resourceUrl: form.resourceUrl };
}

export async function signContract(token: string, _: unknown, fd: FormData) {
  if (await tooManyByIp("contrat", 15)) return { error: "Trop d'essais. Réessaie dans quelques minutes." };
  const c = token ? await db.client.findUnique({ where: { portalToken: token } }) : null;
  if (!c) return { error: "Lien invalide" };
  if (c.contractSignedAt) return { ok: true };
  const name = s(fd, "name");
  if (!name || fd.get("accept") !== "on") return { error: "Saisis ton nom complet et accepte le contrat." };
  const h = await headers();
  await db.client.update({
    where: { id: c.id },
    data: { contractSignedAt: new Date(), contractSignerName: name, contractSignerIp: h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "inconnue", status: c.status === "ONBOARDING" ? "ACTIVE" : c.status },
  });
  const first = await db.milestone.findFirst({ where: { clientId: c.id }, orderBy: { order: "asc" } });
  if (first && !first.done) await db.milestone.update({ where: { id: first.id }, data: { done: true, doneAt: new Date() } });
  return { ok: true };
}

export async function submitClientRequest(token: string, _: unknown, fd: FormData) {
  if (await tooManyByIp("demande", 15)) return { error: "Trop d'envois. Réessaie dans quelques minutes." };
  const c = token ? await db.client.findUnique({ where: { portalToken: token } }) : null;
  if (!c) return { error: "Lien invalide" };
  const message = s(fd, "message").slice(0, 5000);
  if (!message) return { error: "Message vide" };
  await db.clientRequest.create({ data: { clientId: c.id, message } });
  return { ok: true };
}

/** Activation d'un compte invité : le membre choisit son mot de passe puis est connecté. */
export async function acceptInvite(token: string, _: unknown, fd: FormData) {
  if (await tooManyByIp("invitation", 10)) return { error: "Trop d'essais. Réessaie dans quelques minutes." };
  const u = token ? await db.user.findFirst({ where: { inviteToken: token, active: true } }) : null;
  if (!u || (u.invitedAt && Date.now() - u.invitedAt.getTime() > 14 * 864e5)) return { error: "Ce lien d'invitation n'est plus valide (14 jours max). Demande une nouvelle invitation." };
  const pw = s(fd, "password");
  if (pw.length < 10) return { error: "Mot de passe : 10 caractères minimum" };
  if (pw !== s(fd, "confirm")) return { error: "Les deux mots de passe ne correspondent pas" };
  await db.user.update({ where: { id: u.id }, data: { passwordHash: await hashPassword(pw), inviteToken: null, joinedAt: new Date(), name: s(fd, "name") || u.name } });
  await createSession(u.id);
  redirect(homeOf(u));
}
