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
  const p = await db.payment.upsert({
    where: { externalId: ch.id },
    create: {
      externalId: ch.id, source: "STRIPE", amount, currency: ch.currency, status, email,
      description: ch.description || ch.calculated_statement_descriptor || null, paidAt: new Date(ch.created * 1000),
    },
    update: { amount, status, email },
  });
  if (status === "refunded") await db.commission.deleteMany({ where: { paymentId: p.id, status: "DUE" } });
  else await attachPayment(p.id);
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
