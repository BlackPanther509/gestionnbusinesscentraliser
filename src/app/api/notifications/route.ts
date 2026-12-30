import { after, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET() {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "non connecté" }, { status: 401 });
  after(async () => { const { autoSync } = await import("@/lib/integrations/instagram"); await autoSync().catch((e) => console.warn("instagram synchro :", (e as Error).message)); });
  const [items, unread] = await Promise.all([
    db.notification.findMany({ where: { userId: u.id }, orderBy: { createdAt: "desc" }, take: 30 }),
    db.notification.count({ where: { userId: u.id, readAt: null } }),
  ]);
  return NextResponse.json({ items, unread }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: Request) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "non connecté" }, { status: 401 });
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  await db.notification.updateMany({ where: { userId: u.id, readAt: null, ...(id ? { id } : {}) }, data: { readAt: new Date() } });
  return NextResponse.json({ ok: true });
}
