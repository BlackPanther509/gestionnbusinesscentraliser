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
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
