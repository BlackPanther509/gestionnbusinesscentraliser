import { db } from "./db";
import type { Lead, Appointment } from "@prisma/client";

export function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
export function lastMonths(n: number) {
  const out: string[] = [];
  const d = new Date(); d.setDate(1);
  for (let i = n - 1; i >= 0; i--) { const x = new Date(d); x.setMonth(d.getMonth() - i); out.push(monthKey(x)); }
  return out;
}
export const monthLabel = (k: string) => new Date(k + "-01").toLocaleDateString("fr-FR", { month: "short", year: "2-digit" });

export function dayKeys(days: number) {
  const out: string[] = [];
  for (let i = days - 1; i >= 0; i--) { const x = new Date(); x.setDate(x.getDate() - i); out.push(x.toISOString().slice(0, 10)); }
  return out;
}

export function funnelOf(leads: Lead[], appts: Appointment[]) {
  const contacted = leads.filter((l) => l.contactedAt || l.medium !== "SETTING").length;
  const replied = leads.filter((l) => l.repliedAt || ["REPLIED", "CONVERSATION", "BOOKED", "WON"].includes(l.status) || l.medium !== "SETTING").length;
  const leadIds = new Set(leads.map((l) => l.id));
  const a = appts.filter((x) => leadIds.has(x.leadId));
  const bookedLeads = new Set(a.map((x) => x.leadId)).size;
  const showed = new Set(a.filter((x) => x.status === "SHOWED").map((x) => x.leadId)).size;
  const won = leads.filter((l) => l.status === "WON").length;
  return { total: leads.length, contacted, replied, booked: bookedLeads, showed, won };
}

/** Données d'attribution par source/canal : leads, RDV, ventes, cash, LTV. */
export async function attribution(from: Date) {
  const leads = await db.lead.findMany({
    where: { createdAt: { gte: from } },
    include: { appointments: true, deals: { include: { payments: true } }, trackingLink: { include: { owner: true } }, setter: true },
  });
  type Row = { key: string; leads: number; booked: number; showed: number; won: number; contracted: number; cash: number };
  const make = (key: string): Row => ({ key, leads: 0, booked: 0, showed: 0, won: 0, contracted: 0, cash: 0 });
  const bySource = new Map<string, Row>(), byLink = new Map<string, Row>(), byMedium = new Map<string, Row>();
  for (const l of leads) {
    const keys: [Map<string, Row>, string][] = [[bySource, l.channel], [byMedium, `${l.channel} · ${l.medium}`], [byLink, l.trackingLink ? `${l.trackingLink.name}${l.trackingLink.owner ? ` (${l.trackingLink.owner.name})` : ""}` : "— sans lien"]];
    for (const [m, k] of keys) {
      const r = m.get(k) || make(k);
      r.leads++;
      if (l.appointments.length) r.booked++;
      if (l.appointments.some((a) => a.status === "SHOWED")) r.showed++;
      if (l.deals.length) r.won++;
      r.contracted += l.deals.reduce((s, d) => s + d.amountContracted, 0);
      r.cash += l.deals.flatMap((d) => d.payments).filter((p) => p.status === "succeeded").reduce((s, p) => s + p.amount, 0);
      m.set(k, r);
    }
  }
  const sort = (m: Map<string, Row>) => [...m.values()].sort((a, b) => b.cash - a.cash || b.leads - a.leads);
  return { bySource: sort(bySource), byMedium: sort(byMedium), byLink: sort(byLink) };
}
