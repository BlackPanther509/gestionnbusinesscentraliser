import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { webhookToken } from "@/lib/config";
import type { Platform } from "@prisma/client";

/** Webhook générique (Zapier, Make, formulaire de site, ManyChat…) :
 *  POST /api/webhooks/lead?token=… { name, email, phone, handle, channel, medium, hook, notes, setterEmail, link } */
export async function POST(req: Request) {
  const url = new URL(req.url);
  if (url.searchParams.get("token") !== (await webhookToken())) return NextResponse.json({ error: "non autorisé" }, { status: 401 });
  const b = await req.json();
  const channels: Platform[] = ["INSTAGRAM", "LINKEDIN", "YOUTUBE", "TIKTOK", "FACEBOOK", "EMAIL", "WEBSITE", "OTHER"];
  const channel = channels.includes(String(b.channel).toUpperCase() as Platform) ? (String(b.channel).toUpperCase() as Platform) : "OTHER";
  const setter = b.setterEmail ? await db.user.findUnique({ where: { email: b.setterEmail } }) : null;
  const link = b.link ? await db.trackingLink.findUnique({ where: { slug: b.link } }) : null;
  const existing = b.email ? await db.lead.findFirst({ where: { email: { equals: b.email, mode: "insensitive" } } }) : null;
  const data = {
    name: b.name || b.email || b.handle || "Lead", email: b.email || null, phone: b.phone || null, handle: b.handle || null,
    channel: link?.source || channel, medium: String(b.medium || link?.medium || "INBOUND").toUpperCase(), hook: b.hook || null, notes: b.notes || null,
    setterId: setter?.id || link?.ownerId || null, trackingLinkId: link?.id || null,
  };
  const lead = existing ? await db.lead.update({ where: { id: existing.id }, data: { notes: data.notes ?? existing.notes } }) : await db.lead.create({ data });
  return NextResponse.json({ ok: true, id: lead.id });
}
