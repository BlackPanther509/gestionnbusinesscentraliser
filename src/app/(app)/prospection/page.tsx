import Link from "next/link";
import { db } from "@/lib/db";
import { PageHeader, Card, Stat, Grid, RangePicker, Empty, Bar } from "@/components/ui";
import { Funnel, LineC } from "@/components/charts";
import { eur, fmtPct, rangeFrom, PLATFORM_LABEL, LEAD_STATUS_LABEL, startOfDay, groupCount, cn } from "@/lib/utils";
import { funnelOf, dayKeys } from "@/lib/metrics";
import type { Platform, Prisma } from "@prisma/client";

export default async function ProspectionPage({ searchParams }: { searchParams: Promise<{ range?: string; channel?: string; setter?: string }> }) {
  const sp = await searchParams;
  const { from, label, days } = rangeFrom(sp.range);
  const where: Prisma.LeadWhereInput = { createdAt: { gte: from }, ...(sp.channel ? { channel: sp.channel as Platform } : {}), ...(sp.setter ? { setterId: sp.setter } : {}) };
  const [leads, users, msgsToday, todayLeads, todayAppts] = await Promise.all([
    db.lead.findMany({ where, include: { appointments: true, setter: true, deals: { select: { amountContracted: true, payments: { where: { status: "succeeded" }, select: { amount: true } } } } } }),
    db.user.findMany({ where: { active: true } }),
    db.message.findMany({ where: { sentAt: { gte: startOfDay() } }, include: { lead: true } }),
    db.lead.findMany({ where: { OR: [{ contactedAt: { gte: startOfDay() } }, { repliedAt: { gte: startOfDay() } }] } }),
    db.appointment.findMany({ where: { createdAt: { gte: startOfDay() } }, include: { lead: true } }),
  ]);
  const appts = leads.flatMap((l) => l.appointments);
  const f = funnelOf(leads, appts);
  const delays = leads.filter((l) => l.repliedAt && l.respondedAt && l.respondedAt > l.repliedAt).map((l) => (l.respondedAt!.getTime() - l.repliedAt!.getTime()) / 36e5);
  const avgDelay = delays.length ? delays.reduce((a, b) => a + b, 0) / delays.length : 0;
  const outbound = leads.filter((l) => l.medium === "SETTING");
  const replied = outbound.filter((l) => l.repliedAt).length;

  type R = { k: string; leads: number; contacted: number; replied: number; booked: number; won: number; contracted: number; cash: number };
  const agg = (key: (l: (typeof leads)[number]) => string) => {
    const m = new Map<string, R>();
    for (const l of leads) {
      const k = key(l); const r = m.get(k) || { k, leads: 0, contacted: 0, replied: 0, booked: 0, won: 0, contracted: 0, cash: 0 };
      r.contracted += l.deals.reduce((s, d) => s + d.amountContracted, 0); r.cash += l.deals.flatMap((d) => d.payments).reduce((s, p) => s + p.amount, 0);
      r.leads++; if (l.contactedAt) r.contacted++; if (l.repliedAt) r.replied++; if (l.appointments.length) r.booked++; if (l.status === "WON") r.won++;
      m.set(k, r);
    }
    return [...m.values()].sort((a, b) => b.booked - a.booked || b.leads - a.leads);
  };
  const byChannel = agg((l) => PLATFORM_LABEL[l.channel]);
  const bySetter = agg((l) => l.setter?.name || "— non assigné");
  const byHook = agg((l) => (l.hook || "").slice(0, 120) || "").filter((r) => r.k && r.contacted >= 1).sort((a, b) => b.replied / b.contacted - a.replied / a.contacted).slice(0, 10);
  const byFollow = agg((l) => (l.repliedAt ? `Réponse après ${l.followUpCount} relance(s)` : `Sans réponse (${l.followUpCount} relance(s))`)).sort((a, b) => a.k.localeCompare(b.k));
  const lost = groupCount(leads.filter((l) => ["LOST", "NO_FIT"].includes(l.status)), (l) => l.lostReason || LEAD_STATUS_LABEL[l.status]);
  const stuck = groupCount(leads.filter((l) => !["WON", "LOST", "NO_FIT", "BOOKED"].includes(l.status)), (l) => LEAD_STATUS_LABEL[l.status]);
  const trend = dayKeys(Math.min(days, 90)).map((k) => ({ jour: k.slice(5).split("-").reverse().join("/"), leads: leads.filter((l) => l.createdAt.toISOString().slice(0, 10) === k).length, rdv: appts.filter((a) => a.createdAt.toISOString().slice(0, 10) === k).length }));
  const q = (o: Record<string, string | undefined>) => "?" + new URLSearchParams(Object.entries({ range: sp.range, channel: sp.channel, setter: sp.setter, ...o }).filter(([, v]) => v) as [string, string][]).toString();

  const eod = users.filter((u) => u.role !== "DELIVERY").map((u) => ({
    u, sent: msgsToday.filter((m) => m.direction === "OUT" && m.authorId === u.id).length,
    newConv: todayLeads.filter((l) => l.setterId === u.id && l.contactedAt && l.contactedAt >= startOfDay()).length,
    replies: msgsToday.filter((m) => m.direction === "IN" && m.lead.setterId === u.id).length,
    booked: todayAppts.filter((a) => a.setterId === u.id).length,
  }));

  return (
    <>
      <PageHeader title="Performance de prospection" subtitle={label}>
        <RangePicker base="/prospection" current={sp.range} extra={(sp.channel ? `&channel=${sp.channel}` : "") + (sp.setter ? `&setter=${sp.setter}` : "")} />
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-1 text-xs">
        <Link href={q({ channel: undefined })} className={cn("btn-ghost btn-sm", !sp.channel && "is-on")}>Tous canaux</Link>
        {["INSTAGRAM", "LINKEDIN", "TIKTOK", "YOUTUBE", "EMAIL", "WEBSITE"].map((c) => <Link key={c} href={q({ channel: c })} className={cn("btn-ghost btn-sm", sp.channel === c && "is-on")}>{PLATFORM_LABEL[c]}</Link>)}
        <span className="mx-2 text-zinc-300">|</span>
        <Link href={q({ setter: undefined })} className={cn("btn-ghost btn-sm", !sp.setter && "is-on")}>Toute l&apos;équipe</Link>
        {users.filter((u) => u.role !== "DELIVERY").map((u) => <Link key={u.id} href={q({ setter: u.id })} className={cn("btn-ghost btn-sm", sp.setter === u.id && "is-on")}>{u.name}</Link>)}
      </div>
      <Grid cols={5}>
        <Stat label="Leads" value={f.total} hint={`${outbound.length} en prospection sortante`} />
        <Stat label="Taux de réponse (sortant)" value={fmtPct(replied, outbound.filter((l) => l.contactedAt).length)} />
        <Stat label="RDV réservés" value={f.booked} hint={`${fmtPct(f.booked, f.total)} des leads`} />
        <Stat label="Délai moyen de réponse" value={delays.length ? (avgDelay < 1 ? `${Math.round(avgDelay * 60)} min` : `${avgDelay.toFixed(1)} h`) : "—"} hint="entre la réponse du prospect et la nôtre" tone={avgDelay > 12 ? "bad" : avgDelay > 3 ? "warn" : "good"} />
        <Stat label="Ventes" value={f.won} hint={`${eur(leads.flatMap((l) => l.deals).flatMap((d) => d.payments).reduce((s, p) => s + p.amount, 0))} encaissés · ${fmtPct(f.won, f.total)} lead → client`} />
      </Grid>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Entonnoir : où on perd les leads"><Funnel steps={[{ label: "Leads", value: f.total }, { label: "Contactés", value: f.contacted }, { label: "Ont répondu", value: f.replied }, { label: "RDV réservé", value: f.booked }, { label: "RDV tenu", value: f.showed }, { label: "Signés", value: f.won }]} /></Card>
        <Card title="Leads & RDV par jour" className="lg:col-span-2"><LineC data={trend} x="jour" series={[{ key: "leads", label: "Nouveaux leads" }, { key: "rdv", label: "RDV réservés" }]} height={220} /></Card>
      </div>
      <Card title="End of day — aujourd'hui (calculé en temps réel)" className="mt-4">
        <table className="table"><thead><tr><th>Membre</th><th>Nouvelles conversations</th><th>Messages envoyés</th><th>Réponses reçues</th><th>RDV bookés</th></tr></thead><tbody>
          {eod.map((e) => <tr key={e.u.id}><td className="font-medium">{e.u.name}</td><td>{e.newConv}</td><td>{e.sent}</td><td>{e.replies}</td><td className="font-semibold">{e.booked}</td></tr>)}
        </tbody></table>
      </Card>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {[["Par canal", byChannel], ["Par setter", bySetter]].map(([t, rows]) => (
          <Card key={t as string} title={t as string}>
            <div className="overflow-x-auto"><table className="table"><thead><tr><th></th><th>Leads</th><th>Réponse</th><th>RDV</th><th>Lead→RDV</th><th>Ventes</th><th>Encaissé</th><th>Contracté</th></tr></thead><tbody>
              {(rows as R[]).map((r) => <tr key={r.k}><td className="font-medium">{r.k}</td><td>{r.leads}</td><td>{fmtPct(r.replied, r.contacted)}</td><td>{r.booked}</td><td>{fmtPct(r.booked, r.leads)}</td><td>{r.won}</td><td className="font-semibold">{eur(r.cash)}</td><td>{eur(r.contracted)}</td></tr>)}
            </tbody></table></div>
          </Card>
        ))}
        <Card title="Accroches qui font répondre">
          {byHook.length ? <table className="table"><thead><tr><th>Accroche</th><th>Envoyées</th><th>Réponse</th><th>RDV</th></tr></thead><tbody>
            {byHook.map((r) => <tr key={r.k}><td className="max-w-xs text-xs">{r.k}</td><td>{r.contacted}</td><td className="font-medium">{fmtPct(r.replied, r.contacted)}</td><td>{r.booked}</td></tr>)}
          </tbody></table> : <Empty>Les accroches sont capturées automatiquement (1er message envoyé).</Empty>}
        </Card>
        <Card title="Efficacité des relances">
          <table className="table"><thead><tr><th></th><th>Leads</th><th>RDV</th></tr></thead><tbody>
            {byFollow.map((r) => <tr key={r.k}><td>{r.k}</td><td>{r.leads}</td><td>{r.booked}</td></tr>)}
          </tbody></table>
        </Card>
        <Card title="Leads perdus — raisons">
          {lost.length ? lost.map(([k, v]) => <div key={k} className="mb-2"><div className="flex justify-between text-sm"><span>{k}</span><span>{v}</span></div><Bar value={v} max={lost[0][1]} tone="red" /></div>) : <Empty>Aucun lead perdu</Empty>}
        </Card>
        <Card title="Leads bloqués dans le pipeline">
          {stuck.length ? stuck.map(([k, v]) => <div key={k} className="mb-2"><div className="flex justify-between text-sm"><span>{k}</span><span>{v}</span></div><Bar value={v} max={stuck[0][1]} tone="amber" /></div>) : <Empty>—</Empty>}
        </Card>
      </div>
    </>
  );
}
