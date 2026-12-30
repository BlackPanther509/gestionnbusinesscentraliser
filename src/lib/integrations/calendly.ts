import crypto from "node:crypto";
import { db } from "../db";
import { requireConfig, getConfig, setConfig, appUrl } from "../config";
import type { Platform } from "@prisma/client";
import { adFromUtm } from "./ads";

const API = "https://api.calendly.com";

async function cal(path: string, init: RequestInit = {}) {
  if (path.startsWith("http") && new URL(path).origin !== API) throw new Error("Calendly : adresse inattendue refusée"); // le jeton ne part que chez Calendly
  const token = await requireConfig("CALENDLY_TOKEN");
  const r = await fetch(path.startsWith("http") ? path : API + path, {
    ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers || {}) },
  });
  if (!r.ok) throw new Error(`Calendly ${r.status}: ${await r.text()}`);
  return r.status === 204 ? null : r.json();
}

/** Crée l'abonnement webhook Calendly (invitee.created / invitee.canceled) vers l'app. */
export async function setupCalendlyWebhook() {
  const me = await cal("/users/me");
  const user = me.resource.uri as string;
  const org = me.resource.current_organization as string;
  const url = `${appUrl()}/api/webhooks/calendly`;
  const existing = await cal(`/webhook_subscriptions?organization=${encodeURIComponent(org)}&user=${encodeURIComponent(user)}&scope=user`);
  for (const w of existing.collection as { callback_url: string; uri: string }[]) {
    if (w.callback_url === url) await cal(w.uri, { method: "DELETE" });
  }
  const signing_key = crypto.randomBytes(24).toString("hex");
  await cal("/webhook_subscriptions", {
    method: "POST",
    body: JSON.stringify({ url, events: ["invitee.created", "invitee.canceled"], organization: org, user, scope: "user", signing_key }),
  });
  await setConfig("CALENDLY_WEBHOOK_SIGNING_KEY", signing_key);
  return url;
}

export async function verifyCalendly(raw: string, header: string | null) {
  const key = await getConfig("CALENDLY_WEBHOOK_SIGNING_KEY");
  if (!key) return false;
  if (!header) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]));
  if (!parts.t || !parts.v1) return false;
  const expected = crypto.createHmac("sha256", key).update(`${parts.t}.${raw}`).digest("hex");
  return expected.length === parts.v1.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1));
}

type Invitee = {
  uri: string; email: string; name: string; cancel_url?: string;
  questions_and_answers?: { question: string; answer: string }[];
  tracking?: Record<string, string | null>;
  scheduled_event: { uri: string; start_time: string; end_time: string; location?: { join_url?: string; location?: string }; event_memberships?: { user_email: string }[] };
  cancellation?: { reason?: string };
};

const PLATFORMS: Platform[] = ["INSTAGRAM", "LINKEDIN", "YOUTUBE", "TIKTOK", "FACEBOOK", "EMAIL", "WEBSITE", "OTHER"];

export async function handleCalendly(event: string, p: Invitee) {
  const ev = p.scheduled_event;
  if (event === "invitee.canceled") {
    await db.appointment.updateMany({ where: { externalUri: p.uri }, data: { status: "CANCELED", notes: p.cancellation?.reason || undefined } });
    return;
  }
  const t = p.tracking || {};
  const link = t.utm_campaign ? await db.trackingLink.findUnique({ where: { slug: t.utm_campaign } }) : null;
  const src = (t.utm_source || "").toUpperCase() as Platform;
  const ad = await adFromUtm(t);
  const channel: Platform = link?.source ?? (PLATFORMS.includes(src) ? src : src === ("FB" as Platform) ? "FACEBOOK" : "OTHER");

  let lead = await db.lead.findFirst({ where: { email: { equals: p.email, mode: "insensitive" } } });
  if (!lead) {
    lead = await db.lead.create({
      data: {
        name: p.name, email: p.email, channel, medium: ad?.medium || link?.medium || (t.utm_medium || "INBOUND").toUpperCase(),
        adId: ad?.adId, adName: ad?.adName, campaignName: ad?.campaignName,
        status: "BOOKED", trackingLinkId: link?.id, setterId: link?.ownerId, utm: t as object,
        notes: p.questions_and_answers?.map((q) => `${q.question} : ${q.answer}`).join("\n") || null,
      },
    });
  } else {
    lead = await db.lead.update({
      where: { id: lead.id },
      data: { status: "BOOKED", trackingLinkId: lead.trackingLinkId ?? link?.id, setterId: lead.setterId ?? link?.ownerId },
    });
  }
  const hostEmail = ev.event_memberships?.[0]?.user_email;
  const closer = hostEmail ? await db.user.findFirst({ where: { email: { equals: hostEmail, mode: "insensitive" } } }) : null;
  await db.appointment.upsert({
    where: { externalUri: p.uri },
    create: {
      leadId: lead.id, externalUri: p.uri, startAt: new Date(ev.start_time), endAt: new Date(ev.end_time),
      meetingUrl: ev.location?.join_url || ev.location?.location, closerId: closer?.id, setterId: lead.setterId,
    },
    update: { startAt: new Date(ev.start_time), endAt: new Date(ev.end_time), status: "SCHEDULED" },
  });
}

/** Rattrapage : importe les RDV des 30 derniers jours / 60 prochains jours. */
export async function syncCalendly() {
  const me = await cal("/users/me");
  const min = new Date(Date.now() - 30 * 864e5).toISOString();
  const max = new Date(Date.now() + 60 * 864e5).toISOString();
  let url: string | null = `/scheduled_events?user=${encodeURIComponent(me.resource.uri)}&min_start_time=${min}&max_start_time=${max}&count=100`;
  let n = 0;
  while (url) {
    const page: { collection: (Invitee["scheduled_event"] & { status: string })[]; pagination: { next_page: string | null } } = await cal(url);
    for (const ev of page.collection) {
      const inv = await cal(`${ev.uri}/invitees?count=100`);
      for (const i of inv.collection) {
        await handleCalendly(i.status === "canceled" ? "invitee.canceled" : "invitee.created", { ...i, scheduled_event: ev });
        n++;
      }
    }
    url = page.pagination.next_page;
  }
  return n;
}
