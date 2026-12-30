import { NextResponse } from "next/server";
import { stripeClient, handleStripeEvent } from "@/lib/integrations/stripe";
import { requireConfig } from "@/lib/config";

export async function POST(req: Request) {
  const raw = await req.text();
  try {
    const stripe = await stripeClient();
    const event = stripe.webhooks.constructEvent(raw, req.headers.get("stripe-signature") || "", await requireConfig("STRIPE_WEBHOOK_SECRET"));
    await handleStripeEvent(event);
    return NextResponse.json({ received: true });
  } catch (e) {
    console.warn("stripe webhook :", (e as Error).message);
    return NextResponse.json({ error: "événement refusé" }, { status: 400 });
  }
}
