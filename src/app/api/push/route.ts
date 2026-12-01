import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { vapidKeys, pushToUser } from "@/lib/notify";

/** Clé publique pour abonner un appareil. */
export async function GET() {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "non connecté" }, { status: 401 });
  const { publicKey } = await vapidKeys();
  return NextResponse.json({ publicKey, devices: await db.pushSubscription.count({ where: { userId: u.id } }) });
}

/** Enregistre l'appareil puis envoie une notification de test. */
export async function POST(req: Request) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "non connecté" }, { status: 401 });
  const b = (await req.json().catch(() => null)) as { subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }; device?: string } | null;
  const s = b?.subscription;
  if (!s?.endpoint || !s.keys?.p256dh || !s.keys?.auth || !/^https:\/\//.test(s.endpoint)) return NextResponse.json({ error: "abonnement invalide" }, { status: 400 });
  await db.pushSubscription.upsert({
    where: { endpoint: s.endpoint },
    create: { userId: u.id, endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth, device: (b?.device || "").slice(0, 120) },
    update: { userId: u.id, p256dh: s.keys.p256dh, auth: s.keys.auth },
  });
  await pushToUser(u.id, { title: "Notifications activées ✅", body: "Tu seras prévenu dès qu'un prospect entre dans le pipeline.", href: "/prospection/pipeline" });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "non connecté" }, { status: 401 });
  const { endpoint } = (await req.json().catch(() => ({}))) as { endpoint?: string };
  if (endpoint) await db.pushSubscription.deleteMany({ where: { endpoint, userId: u.id } });
  return NextResponse.json({ ok: true });
}
