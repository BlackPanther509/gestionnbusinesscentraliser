"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, requireSection } from "@/lib/auth";
import { validateSale, attachPayment, computeCommissions } from "@/lib/business";
import { importStripeHistory } from "@/lib/integrations/stripe";
import { syncCalendly, setupCalendlyWebhook } from "@/lib/integrations/calendly";
import { syncFathom } from "@/lib/integrations/fathom";
import { analyzeCall, runAgent } from "@/lib/agents";
import { s, so, n, d, b, msg } from "./_h";
import type { ApptStatus, Outcome } from "@prisma/client";

export async function updateAppointment(fd: FormData) {
  await requireSection("sales");
  const id = s(fd, "id");
  const q = s(fd, "qualified");
  const outcome = (s(fd, "outcome") || undefined) as Outcome | undefined;
  const appt = await db.appointment.update({
    where: { id },
    data: {
      status: (s(fd, "status") || undefined) as ApptStatus | undefined,
      qualified: q === "" ? undefined : q === "yes" ? true : q === "no" ? false : null,
      outcome, objection: fd.has("objection") ? so(fd, "objection") : undefined, lostReason: fd.has("lostReason") ? so(fd, "lostReason") : undefined,
      notes: fd.has("notes") ? so(fd, "notes") : undefined, closerId: fd.has("closerId") ? so(fd, "closerId") : undefined,
      startAt: d(fd, "startAt") ?? undefined,
    },
  });
  if (outcome === "LOST") await db.lead.update({ where: { id: appt.leadId }, data: { status: "LOST", lostReason: appt.lostReason || appt.objection } });
  if (s(fd, "status") === "NO_SHOW") await db.lead.update({ where: { id: appt.leadId }, data: { status: "FOLLOW_UP", nextFollowUpAt: new Date() } });
  revalidatePath("/sales/rdv");
  revalidatePath("/sales");
}

export async function deleteAppointment(id: string) {
  await requireSection("sales");
  await db.appointment.delete({ where: { id } });
  revalidatePath("/sales/rdv");
}

export async function validateSaleAction(fd: FormData) {
  await requireSection("sales");
  const appt = s(fd, "appointmentId") ? await db.appointment.findUnique({ where: { id: s(fd, "appointmentId") } }) : null;
  const leadId = appt?.leadId || s(fd, "leadId");
  const email = so(fd, "email");
  if (email) await db.lead.update({ where: { id: leadId }, data: { email } });
  let r;
  try {
    r = await validateSale({
      appointmentId: appt?.id, leadId, offerId: so(fd, "offerId"), amount: n(fd, "amount"), installments: n(fd, "installments", 1),
      closerId: so(fd, "closerId") ?? appt?.closerId, setterId: appt?.setterId, ownerId: so(fd, "ownerId"), sendEmails: b(fd, "sendEmails"),
    });
  } catch (e) {
    redirect(`/sales/rdv?error=${encodeURIComponent(msg(e))}`);
  }
  const note = r.emailResult.ok ? "Email de bienvenue + contrat envoyés" : `Client créé — email non envoyé (${r.emailResult.error})`;
  redirect(`/delivery/${r.client.id}?notice=${encodeURIComponent(note)}`);
}

export async function addPayment(fd: FormData) {
  await requireSection("sales");
  const p = await db.payment.create({
    data: { amount: n(fd, "amount"), email: so(fd, "email"), description: so(fd, "description"), paidAt: d(fd, "paidAt") || new Date(), source: "MANUAL", dealId: so(fd, "dealId") },
  });
  if (p.dealId) {
    const deal = await db.deal.findUnique({ where: { id: p.dealId } });
    await db.payment.update({ where: { id: p.id }, data: { clientId: deal?.clientId } });
    await computeCommissions(p.id);
  } else await attachPayment(p.id);
  revalidatePath("/sales/paiements");
}

export async function linkPayment(fd: FormData) {
  await requireSection("sales");
  const deal = so(fd, "dealId") ? await db.deal.findUnique({ where: { id: s(fd, "dealId") } }) : null;
  await db.payment.update({ where: { id: s(fd, "id") }, data: { dealId: deal?.id ?? null, clientId: deal?.clientId ?? null } });
  await db.commission.deleteMany({ where: { paymentId: s(fd, "id"), status: "DUE" } });
  await computeCommissions(s(fd, "id"));
  revalidatePath("/sales/paiements");
}

export async function deletePayment(id: string) {
  await requireSection("sales"); await requireUser(["ADMIN"]);
  await db.payment.delete({ where: { id } });
  revalidatePath("/sales/paiements");
}

export async function importStripeAction() {
  await requireSection("sales");
  try { await runAgent("import-stripe", async () => `${await importStripeHistory(365)} paiements`); }
  catch (e) { redirect(`/sales/paiements?error=${encodeURIComponent(msg(e))}`); }
  revalidatePath("/sales/paiements");
}

export async function setCommissionPaid(id: string, paid: boolean) {
  await requireSection("sales"); await requireUser(["ADMIN"]);
  await db.commission.update({ where: { id }, data: { status: paid ? "PAID" : "DUE", paidAt: paid ? new Date() : null } });
  revalidatePath("/sales/commissions");
}

export async function payAllCommissions(userId: string) {
  await requireSection("sales"); await requireUser(["ADMIN"]);
  await db.commission.updateMany({ where: { userId, status: "DUE" }, data: { status: "PAID", paidAt: new Date() } });
  revalidatePath("/sales/commissions");
}

export async function analyzeCallAction(id: string) {
  await requireSection("sales");
  try { await runAgent("analyse-appel", () => analyzeCall(id)); }
  catch (e) { redirect(`/sales/appels/${id}?error=${encodeURIComponent(msg(e))}`); }
  revalidatePath(`/sales/appels/${id}`);
}

export async function addCallManual(fd: FormData) {
  await requireSection("sales");
  const c = await db.call.create({
    data: {
      provider: "MANUEL", title: s(fd, "title") || "Appel", startedAt: d(fd, "startedAt") || new Date(), durationMin: n(fd, "durationMin"),
      transcript: so(fd, "transcript"), summary: so(fd, "summary"), recordingUrl: so(fd, "recordingUrl"),
      leadId: so(fd, "leadId"), clientId: so(fd, "clientId"), appointmentId: so(fd, "appointmentId"),
    },
  });
  redirect(`/sales/appels/${c.id}`);
}

export async function syncCallsAction() {
  await requireSection("sales");
  try { await runAgent("synchro-appels", async () => `${await syncFathom()} appels`); }
  catch (e) { redirect(`/sales/appels?error=${encodeURIComponent(msg(e))}`); }
  revalidatePath("/sales/appels");
}

export async function syncCalendlyAction() {
  await requireSection("sales");
  try { await runAgent("synchro-calendly", async () => `${await syncCalendly()} RDV`); }
  catch (e) { redirect(`/sales/rdv?error=${encodeURIComponent(msg(e))}`); }
  revalidatePath("/sales/rdv");
}

export async function setupCalendlyAction() {
  await requireSection("sales"); await requireUser(["ADMIN"]);
  let url = "";
  try { url = await setupCalendlyWebhook(); }
  catch (e) { redirect(`/reglages?error=${encodeURIComponent(msg(e))}`); }
  redirect(`/reglages?notice=${encodeURIComponent("Webhook Calendly créé → " + url)}`);
}

export async function createPaymentLinkAction(fd: FormData) {
  await requireSection("sales");
  const { createPaymentLink } = await import("@/lib/integrations/stripe");
  const offerId = so(fd, "offerId");
  const offer = offerId ? await db.offer.findUnique({ where: { id: offerId } }) : null;
  const amount = n(fd, "amount") || offer?.price || 0;
  const name = s(fd, "name") || offer?.name || "Accompagnement";
  if (amount <= 0) redirect("/sales/paiements?error=Indique+un+montant");
  let url = "";
  try { url = (await createPaymentLink({ name, amount, installments: n(fd, "installments", 1), offerId, leadId: so(fd, "leadId") })).url; }
  catch (e) { redirect(`/sales/paiements?error=${encodeURIComponent(`Stripe : ${msg(e)}`)}`); }
  revalidatePath("/sales/paiements");
  redirect(`/sales/paiements?notice=${encodeURIComponent("Lien de paiement créé : " + url)}`);
}

export async function deactivatePaymentLinkAction(id: string) {
  await requireSection("sales");
  const { deactivatePaymentLink } = await import("@/lib/integrations/stripe");
  await deactivatePaymentLink(id);
  revalidatePath("/sales/paiements");
}
