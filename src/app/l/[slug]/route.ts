import { NextResponse } from "next/server";
import { db } from "@/lib/db";

/** Lien de tracking : /l/mon-lien → compte le clic et redirige avec les UTM (relayés par Calendly / formulaires). */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const link = await db.trackingLink.findUnique({ where: { slug } });
  if (!link) return NextResponse.json({ error: "lien introuvable" }, { status: 404 });
  await db.$transaction([
    db.trackingLink.update({ where: { id: link.id }, data: { clicks: { increment: 1 } } }),
    db.click.create({ data: { linkId: link.id, referrer: req.headers.get("referer"), userAgent: req.headers.get("user-agent") } }),
  ]);
  const dest = new URL(link.destination);
  dest.searchParams.set("utm_source", link.source.toLowerCase());
  dest.searchParams.set("utm_medium", link.medium.toLowerCase());
  dest.searchParams.set("utm_campaign", link.slug);
  return NextResponse.redirect(dest.toString(), 302);
}
