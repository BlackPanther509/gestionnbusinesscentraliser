import { same } from "../totp";
import crypto from "node:crypto";
import { db } from "../db";
import { getConfig, requireConfig } from "../config";

/** Vérification signature (format Standard Webhooks : webhook-id / webhook-timestamp / webhook-signature). */
export async function verifyFathom(raw: string, h: Headers) {
  const secret = await getConfig("FATHOM_WEBHOOK_SECRET");
  if (!secret) return false;
  const id = h.get("webhook-id"), ts = h.get("webhook-timestamp"), sig = h.get("webhook-signature");
  if (!id || !ts || !sig) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false; // un ancien message ne peut pas être rejoué
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const expected = crypto.createHmac("sha256", key).update(`${id}.${ts}.${raw}`).digest("base64");
  return sig.split(" ").some((s) => same(s.split(",")[1] || "", expected));
}

type FathomMeeting = {
  recording_id?: number | string; title?: string; meeting_title?: string; url?: string; share_url?: string;
  created_at?: string; scheduled_start_time?: string; recording_start_time?: string; recording_end_time?: string;
  calendar_invitees?: { name?: string; email?: string; is_external?: boolean }[];
  transcript?: { speaker?: { display_name?: string }; text: string; timestamp?: string }[] | null;
  default_summary?: { markdown_formatted?: string } | null;
  action_items?: { description?: string }[] | null;
};

/** Enregistre un appel et le rattache au lead / client / RDV par l'email des participants. */
export async function upsertFathomMeeting(m: FathomMeeting) {
  const externalId = String(m.recording_id ?? m.url ?? m.share_url);
  const start = new Date(m.recording_start_time || m.scheduled_start_time || m.created_at || Date.now());
  const end = m.recording_end_time ? new Date(m.recording_end_time) : null;
  const transcript = m.transcript?.map((t) => `[${t.timestamp ?? ""}] ${t.speaker?.display_name ?? "?"}: ${t.text}`).join("\n") ?? null;
  const emails = (m.calendar_invitees || []).filter((i) => i.is_external !== false && i.email).map((i) => i.email!.toLowerCase());

  let leadId: string | null = null, clientId: string | null = null, appointmentId: string | null = null;
  for (const email of emails) {
    const client = await db.client.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
    if (client) clientId = client.id;
    const lead = await db.lead.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
    if (lead) {
      leadId = lead.id;
      const appt = await db.appointment.findFirst({
        where: { leadId: lead.id, startAt: { gte: new Date(start.getTime() - 3 * 36e5), lte: new Date(start.getTime() + 3 * 36e5) } },
      });
      if (appt) {
        appointmentId = appt.id;
        if (appt.status === "SCHEDULED") await db.appointment.update({ where: { id: appt.id }, data: { status: "SHOWED" } });
      }
    }
  }
  const summary = [m.default_summary?.markdown_formatted, m.action_items?.length ? "\n**Actions :**\n" + m.action_items.map((a) => `- ${a.description}`).join("\n") : ""].filter(Boolean).join("\n");
  const data = {
    title: m.meeting_title || m.title || "Appel", startedAt: start, durationMin: end ? (end.getTime() - start.getTime()) / 6e4 : 0,
    recordingUrl: m.share_url || m.url, summary: summary || null, transcript, attendees: (m.calendar_invitees || []) as object,
    leadId, clientId, appointmentId,
  };
  return db.call.upsert({ where: { externalId }, create: { externalId, provider: "FATHOM", ...data }, update: data });
}

/** Rattrapage via l'API Fathom (derniers appels). */
export async function syncFathom() {
  const key = await requireConfig("FATHOM_API_KEY");
  let cursor: string | null = null, n = 0;
  const after = new Date(Date.now() - 30 * 864e5).toISOString();
  do {
    const u = new URL("https://api.fathom.ai/external/v1/meetings");
    u.searchParams.set("include_transcript", "true");
    u.searchParams.set("include_summary", "true");
    u.searchParams.set("include_action_items", "true");
    u.searchParams.set("created_after", after);
    if (cursor) u.searchParams.set("cursor", cursor);
    const r = await fetch(u, { headers: { "X-Api-Key": key } });
    if (!r.ok) throw new Error(`Fathom ${r.status}: ${await r.text()}`);
    const j = await r.json();
    for (const m of j.items || []) { await upsertFathomMeeting(m); n++; }
    cursor = j.next_cursor || null;
  } while (cursor && n < 500);
  return n;
}
