import Stripe from "stripe";
import { db } from "../db";
import { requireConfig } from "../config";
import { attachPayment } from "../business";

export async function stripeClient() {
  return new Stripe(await requireConfig("STRIPE_SECRET_KEY"));
}

async function emailOf(stripe: Stripe, ch: Stripe.Charge) {
  if (ch.billing_details?.email) return ch.billing_details.email;
  if (ch.receipt_email) return ch.receipt_email;
  if (typeof ch.customer === "string") {
    const c = await stripe.customers.retrieve(ch.customer);
    if (!c.deleted) return c.email;
  }
  return null;
}

/** Enregistre (idempotent) une charge Stripe comme paiement, la rattache et calcule les commissions. */
export async function upsertCharge(stripe: Stripe, ch: Stripe.Charge) {
  const refunded = ch.amount_refunded || 0;
  const amount = (ch.amount - refunded) / 100;
  const status = ch.status === "succeeded" ? (ch.refunded ? "refunded" : "succeeded") : ch.status;
  const email = await emailOf(stripe, ch);
  const isNew = !(await db.payment.findUnique({ where: { externalId: ch.id }, select: { id: true } }));
  const p = await db.payment.upsert({
    where: { externalId: ch.id },
    create: {
      externalId: ch.id, source: "STRIPE", amount, currency: ch.currency, status, email,
      description: ch.description || ch.calculated_statement_descriptor || null, paidAt: new Date(ch.created * 1000),
    },
    update: { amount, status, email },
  });
  // paiement via un lien créé depuis l'app : rattaché directement au prospect
  const leadId = ch.metadata?.leadId;
  if (leadId && !p.dealId) {
    const lead = await db.lead.findUnique({ where: { id: leadId }, include: { deals: { orderBy: { signedAt: "desc" }, take: 1 } } });
    if (lead?.deals[0]) await db.payment.update({ where: { id: p.id }, data: { dealId: lead.deals[0].id, clientId: lead.deals[0].clientId } });
    else if (lead && !email) await db.payment.update({ where: { id: p.id }, data: { email: lead.email } });
  }
  if (status === "refunded") await db.commission.deleteMany({ where: { paymentId: p.id, status: "DUE" } });
  else await attachPayment(p.id);
  if (isNew && status === "succeeded" && Date.now() - ch.created * 1000 < 2 * 864e5) {
    const { notify } = await import("../notify");
    await notify({ kind: "PAYMENT", title: `💰 Paiement reçu : ${new Intl.NumberFormat("fr-FR", { style: "currency", currency: ch.currency.toUpperCase() }).format(amount)}`, body: email || ch.description || "", href: "/sales/paiements" }).catch(() => {});
  }
  return p;
}

export async function handleStripeEvent(event: Stripe.Event) {
  const stripe = await stripeClient();
  if (event.type === "charge.succeeded" || event.type === "charge.refunded" || event.type === "charge.updated") {
    await upsertCharge(stripe, event.data.object as Stripe.Charge);
  } else if (event.type === "checkout.session.completed" || event.type === "invoice.paid") {
    // la charge correspondante arrive aussi via charge.succeeded ; on s'assure qu'elle est bien enregistrée
    const obj = event.data.object as { payment_intent?: string | Stripe.PaymentIntent | null };
    const pi = typeof obj.payment_intent === "string" ? obj.payment_intent : obj.payment_intent?.id;
    if (pi) {
      const charges = await stripe.charges.list({ payment_intent: pi, limit: 5 });
      for (const ch of charges.data) if (ch.status === "succeeded") await upsertCharge(stripe, ch);
    }
  }
}

/** Import de l'historique (90 jours par défaut). */
export async function importStripeHistory(days = 90) {
  const stripe = await stripeClient();
  let n = 0;
  for await (const ch of stripe.charges.list({ limit: 100, created: { gte: Math.floor(Date.now() / 1000) - days * 86400 } })) {
    if (ch.status !== "succeeded") continue;
    await upsertCharge(stripe, ch);
    n++;
  }
  return n;
}

/** Crée un lien de paiement Stripe (paiement unique ou mensualités) et l'enregistre dans l'app. */
export async function createPaymentLink(input: { name: string; amount: number; currency?: string; installments?: number; offerId?: string | null; leadId?: string | null; redirectUrl?: string | null }) {
  const stripe = await stripeClient();
  const currency = (input.currency || "eur").toLowerCase();
  const n = Math.max(1, Math.min(24, Math.round(input.installments || 1)));
  const unit = Math.round((input.amount / n) * 100);
  if (unit < 50) throw new Error("Montant trop faible pour Stripe (0,50 € minimum).");
  const metadata: Record<string, string> = { source: "ummiz", ...(input.offerId ? { offerId: input.offerId } : {}), ...(input.leadId ? { leadId: input.leadId } : {}) };
  const product = await stripe.products.create({ name: input.name, metadata });
  const price = await stripe.prices.create({ product: product.id, currency, unit_amount: unit, ...(n > 1 ? { recurring: { interval: "month" as const } } : {}) });
  const link = await stripe.paymentLinks.create({
    line_items: [{ price: price.id, quantity: 1 }],
    metadata,
    ...(n > 1 ? { subscription_data: { metadata: { ...metadata, installments: String(n) } } } : { payment_intent_data: { metadata } }),
    ...(input.redirectUrl ? { after_completion: { type: "redirect" as const, redirect: { url: input.redirectUrl } } } : {}),
    allow_promotion_codes: true,
    billing_address_collection: "auto",
    phone_number_collection: { enabled: true },
  });
  return db.paymentLink.create({ data: { stripeId: link.id, url: link.url, name: input.name, amount: input.amount, currency, installments: n, offerId: input.offerId || null, leadId: input.leadId || null } });
}

export async function deactivatePaymentLink(id: string) {
  const stripe = await stripeClient();
  const l = await db.paymentLink.findUniqueOrThrow({ where: { id } });
  await stripe.paymentLinks.update(l.stripeId, { active: false }).catch(() => {});
  await db.paymentLink.update({ where: { id }, data: { active: false } });
}
