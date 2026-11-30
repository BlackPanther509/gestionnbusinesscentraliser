import Link from "next/link";
import { db } from "@/lib/db";
import { PageHeader, Stat, Grid, Card, Badge, Empty, RangePicker, Health, Avatar } from "@/components/ui";
import { BarC, Funnel } from "@/components/charts";
import { eur, num, fmtPct, rangeFrom, dateTimeFr, LEAD_STATUS_LABEL, startOfDay } from "@/lib/utils";
import { lastMonths, monthKey, monthLabel, funnelOf } from "@/lib/metrics";
import { clientHealth } from "@/lib/business";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range } = await searchParams;
  const { from, label } = rangeFrom(range);
  const year = new Date(); year.setMonth(year.getMonth() - 11); year.setDate(1); year.setHours(0, 0, 0, 0);
  const [leads, appts, deals, payments, txYear, payYear, clients, upcoming, followUps, runs, settingsCount] = await Promise.all([
    db.lead.findMany({ where: { createdAt: { gte: from } } }),
    db.appointment.findMany({ where: { startAt: { gte: from } } }),
    db.deal.findMany({ where: { signedAt: { gte: from } } }),
    db.payment.findMany({ where: { paidAt: { gte: from }, status: "succeeded" } }),
    db.transaction.findMany({ where: { date: { gte: year } } }),
    db.payment.findMany({ where: { paidAt: { gte: year }, status: "succeeded" } }),
    db.client.findMany({ where: { status: { in: ["ONBOARDING", "ACTIVE"] } }, include: { sessions: true, milestones: true, requests: true, calls: true } }),
    db.appointment.findMany({ where: { startAt: { gte: new Date() }, status: "SCHEDULED" }, include: { lead: true, closer: true }, orderBy: { startAt: "asc" }, take: 6 }),
    db.lead.findMany({ where: { status: "FOLLOW_UP" }, orderBy: { lastMessageAt: "asc" }, take: 6 }),
    db.agentRun.findMany({ orderBy: { startedAt: "desc" }, take: 6 }),
    db.setting.count(),
  ]);
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const goalTarget = Number((await db.setting.findUnique({ where: { key: "MONTHLY_GOAL" } }))?.value || 0);
  const monthCash = payYear.filter((p) => p.paidAt >= monthStart).reduce((s, p) => s + p.amount, 0);
  const goalPct = goalTarget ? Math.min(100, Math.round((monthCash / goalTarget) * 100)) : 0;
  const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate();
  const R = 66, C = 2 * Math.PI * R;
  const cash = payments.reduce((s, p) => s + p.amount, 0);
  const contracted = deals.reduce((s, d) => s + d.amountContracted, 0);
  const expenses = txYear.filter((t) => t.date >= from && t.amount < 0 && t.category !== "Transfert interne").reduce((s, t) => s - t.amount, 0);
  const showed = appts.filter((a) => a.status === "SHOWED").length;
  const won = appts.filter((a) => a.outcome === "WON").length;
  const f = funnelOf(leads, appts);
  const months = lastMonths(12).map((k) => ({
    mois: monthLabel(k),
    encaisse: payYear.filter((p) => monthKey(p.paidAt) === k).reduce((s, p) => s + p.amount, 0),
    depenses: txYear.filter((t) => monthKey(t.date) === k && t.amount < 0 && t.category !== "Transfert interne").reduce((s, t) => s - t.amount, 0),
  }));
  const health = clients.map((c) => ({ c, h: clientHealth(c) })).sort((a, b) => a.h.score - b.h.score);
  const today = startOfDay();

  return (
    <>
      <PageHeader title="Aperçu" subtitle={label}>
        <RangePicker base="/" current={range} />
      </PageHeader>
      {settingsCount <= 1 && (
        <div className="mb-4 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
          👋 Commence par <Link href="/reglages?tab=integrations" className="font-semibold underline">connecter tes outils</Link> (Stripe, Calendly, Claude, réseaux…), créer tes <Link href="/reglages?tab=offres" className="font-semibold underline">offres</Link> et ajouter ton <Link href="/reglages?tab=equipe" className="font-semibold underline">équipe</Link>.
        </div>
      )}
      <Grid cols={4}>
        <Stat label="Cash encaissé" value={eur(cash)} hint={`${eur(contracted)} contractés`} />
        <Stat label="Résultat (encaissé − dépenses)" value={eur(cash - expenses)} hint={`${eur(expenses)} de dépenses`} tone={cash - expenses >= 0 ? "good" : "bad"} />
        <Stat label="Leads" value={num(leads.length)} hint={`${appts.length} RDV planifiés`} />
        <Stat label="Taux de closing" value={fmtPct(won, showed)} hint={`${won} ventes / ${showed} RDV tenus · présence ${fmtPct(appts.filter((a) => a.startAt < new Date() && a.status === "SHOWED").length, appts.filter((a) => a.startAt < new Date() && a.status !== "CANCELED").length)}`} />
      </Grid>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="card flex flex-col !border-transparent lg:col-span-3" style={{ background: "var(--pine)", color: "var(--on-pine)" }}>
          <div className="card__head"><h2 className="card__title">Objectif de {now.toLocaleDateString("fr-FR", { month: "long" })}</h2></div>
          {goalTarget ? (
            <div className="grid flex-1 content-center justify-items-center gap-3">
              <div className="relative aspect-square w-full max-w-[168px]">
                <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90" aria-hidden="true">
                  <circle cx="80" cy="80" r={R} fill="none" stroke="currentColor" strokeOpacity=".13" strokeWidth="15" />
                  <circle cx="80" cy="80" r={R} fill="none" stroke="var(--butter)" strokeWidth="15" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - goalPct / 100)} />
                </svg>
                <div className="absolute inset-0 grid place-content-center text-center"><b className="text-[38px] font-semibold leading-none tracking-[-0.03em]">{goalPct}%</b><span className="mt-1 text-xs opacity-70">atteint</span></div>
              </div>
              <p className="text-center text-[13px] opacity-85">{eur(monthCash)} encaissés sur {eur(goalTarget)}<br />{daysLeft} jour{daysLeft > 1 ? "s" : ""} restant{daysLeft > 1 ? "s" : ""}</p>
            </div>
          ) : (
            <div className="grid flex-1 content-center gap-3 text-[13px] opacity-90">
              <p>Fixe ton objectif d&apos;encaissement mensuel pour suivre ta progression ici.</p>
              <Link href="/reglages?tab=general" className="btn w-fit !bg-[var(--cream)] !text-[#17191a]">Définir l&apos;objectif</Link>
            </div>
          )}
        </section>
        <Card title="Encaissements vs dépenses (12 mois)" className="lg:col-span-6">
          <BarC data={months} x="mois" series={[{ key: "encaisse", label: "Encaissé", color: "#2f7a52" }, { key: "depenses", label: "Dépenses", color: "#c8431f" }]} />
        </Card>
        <Card title="Entonnoir global" className="lg:col-span-3">
          <Funnel steps={[{ label: "Leads", value: f.total }, { label: "Contactés", value: f.contacted }, { label: "Réponses", value: f.replied }, { label: "RDV pris", value: f.booked }, { label: "RDV tenus", value: f.showed }, { label: "Signés", value: f.won }]} />
        </Card>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Prochains rendez-vous" action={<Link href="/sales/rdv" className="text-xs text-indigo-600">Tout voir</Link>}>
          {upcoming.length ? <ul className="space-y-2 text-sm">{upcoming.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-2"><span className="flex items-center gap-2.5"><Avatar name={a.lead.name} size={28} /><Link href={`/prospection/leads/${a.leadId}`} className="font-medium hover:underline">{a.lead.name}</Link></span><span className="text-zinc-500">{dateTimeFr(a.startAt)}{a.closer ? ` · ${a.closer.name}` : ""}</span></li>
          ))}</ul> : <Empty>Aucun RDV à venir</Empty>}
        </Card>
        <Card title="Leads à relancer" action={<Link href="/prospection/pipeline" className="text-xs text-indigo-600">Pipeline</Link>}>
          {followUps.length ? <ul className="space-y-2 text-sm">{followUps.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-2"><span className="flex items-center gap-2.5"><Avatar name={l.name} size={28} /><Link href={`/prospection/inbox?lead=${l.id}`} className="font-medium hover:underline">{l.name}</Link></span><Badge tone="amber">relance {l.followUpCount + 1}</Badge></li>
          ))}</ul> : <Empty>Rien à relancer 🎉</Empty>}
        </Card>
        <Card title="Santé clients" action={<Link href="/delivery" className="text-xs text-indigo-600">Delivery</Link>}>
          {health.length ? <ul className="space-y-2 text-sm">{health.slice(0, 6).map(({ c, h }) => (
            <li key={c.id} className="flex items-center justify-between gap-2"><span className="flex items-center gap-2.5"><Avatar name={c.name} size={28} /><Link href={`/delivery/${c.id}`} className="font-medium hover:underline">{c.name}</Link></span><Health score={h.score} /></li>
          ))}</ul> : <Empty>Aucun client actif</Empty>}
        </Card>
      </div>
      <Card title="Activité des agents autonomes" className="mt-4" action={<Link href="/reglages?tab=agents" className="text-xs text-indigo-600">Détails</Link>}>
        {runs.length ? <ul className="space-y-1.5 text-sm">{runs.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-2"><Badge tone={r.status === "OK" ? "green" : r.status === "ERROR" ? "red" : "blue"}>{r.status}</Badge><span className="font-medium">{r.job}</span><span className="text-zinc-400">{dateTimeFr(r.startedAt)}</span><span className="truncate text-zinc-500">{r.message}</span></li>
        ))}</ul> : <Empty>Les agents tourneront automatiquement (toutes les heures / chaque matin) une fois les intégrations configurées.</Empty>}
      </Card>
      <p className="mt-4 text-xs text-zinc-400">Aujourd&apos;hui : {today.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} · statuts leads : {Object.values(LEAD_STATUS_LABEL).length} étapes suivies</p>
    </>
  );
}
