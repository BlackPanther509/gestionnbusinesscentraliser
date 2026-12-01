import webpush from "web-push";
import { db } from "./db";
import { getConfig, setConfig, appUrl } from "./config";

/** Clés VAPID générées une seule fois et stockées chiffrées (la clé privée ne quitte jamais le serveur). */
export async function vapidKeys() {
  let pub = await getConfig("VAPID_PUBLIC_KEY"), priv = await getConfig("VAPID_PRIVATE_KEY");
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys();
    await setConfig("VAPID_PUBLIC_KEY", k.publicKey); await setConfig("VAPID_PRIVATE_KEY", k.privateKey);
    pub = k.publicKey; priv = k.privateKey;
  }
  return { publicKey: pub, privateKey: priv };
}

async function ownerId() {
  return (await db.user.findFirst({ where: { role: "ADMIN" }, orderBy: { createdAt: "asc" }, select: { id: true } }))?.id ?? null;
}

/** Envoie une notification push à tous les appareils d'un membre (abonnements expirés nettoyés). */
export async function pushToUser(userId: string, payload: { title: string; body: string; href?: string; tag?: string }) {
  const subs = await db.pushSubscription.findMany({ where: { userId } });
  if (!subs.length) return 0;
  const { publicKey, privateKey } = await vapidKeys();
  webpush.setVapidDetails(appUrl().startsWith("https") ? appUrl() : "mailto:notifications@ummiz.app", publicKey, privateKey);
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ ...payload, href: payload.href || "/" }), { TTL: 3600, urgency: "high" });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
    }
  }));
  return sent;
}

/**
 * Notification dans la cloche + push sur téléphone.
 * `to` : liste d'ids de membres ; le propriétaire est toujours inclus.
 */
export async function notify(n: { kind: string; title: string; body?: string; href?: string; to?: (string | null | undefined)[]; push?: boolean; tag?: string }) {
  const owner = await ownerId();
  const users = [...new Set([owner, ...(n.to || [])].filter(Boolean) as string[])];
  await db.notification.createMany({ data: users.map((userId) => ({ userId, kind: n.kind, title: n.title, body: n.body || "", href: n.href })) });
  if (n.push !== false) await Promise.all(users.map((u) => pushToUser(u, { title: n.title, body: n.body || "", href: n.href, tag: n.tag || `${n.kind}-${Date.now()}` }).catch(() => 0)));
}
