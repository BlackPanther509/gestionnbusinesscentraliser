import Link from "next/link";
import { db } from "@/lib/db";
import { PageHeader, Card, Stat, Grid, RangePicker, Empty, Bar } from "@/components/ui";
import { BarC, Funnel } from "@/components/charts";
import { eur, fmtPct, pct, rangeFrom, groupCount, PLATFORM_LABEL, cn } from "@/lib/utils";
import { lastMonths, monthKey, monthLabel } from "@/lib/metrics";

export default async function ClosingPage({ searchParams }: { searchParams: Promise<{ range?: string; closer?: string }> }) {
  const sp = await searchParams;
  const { from, label } = rangeFrom(sp.range);
  const cf = sp.closer ? { closerId: sp.closer } : {};
  const year = new Date(); year.setMonth(year.getMonth() - 11); year.setDate(1);
  const [appts, deals, payments, allClients, users, dealsYear, payYear] = await Promise.all([
    db.appointment.findMany({ where: { startAt: { gte: from }, ...cf }, include: { closer: true } }),
    db.deal.findMany({ where: { signedAt: { gte: from }, ...cf }, include: { payments: true, closer: true, lead: true, offer: true } }),
    db.payment.findMany({ where: { paidAt: { gte: from }, status: "succeeded", ...(sp.closer ? { deal: { closerId: sp.closer } } : {}) } }),
    db.client.findMany({ include: { payments: { where: { status: "succeeded" } }, lead: true } }),
    db.user.findMany({ where: { active: true, role: { in: ["ADMIN", "CLOSER"] } } }),
    db.deal.findMany({ where: { signedAt: { gte: year }, ...cf } }),
    db.payment.findMany({ where: { paidAt: { gte: year }, status: "succeeded" } }),
  ]);
  const past = appts.filter((a) => a.startAt < new Date() && a.status !== "CANCELED");
  const showed = appts.filter((a) => a.status === "SHOWED");
  const showedPast = past.filter((a) => a.status === "SHOWED").length;
  const qualified = showed.filter((a) => a.qualified === true);
  const won = appts.filter((a) => a.outcome === "WON");
  const contracted = deals.reduce((s, d) => s + d.amountContracted, 0);
  const collectedOnDeals = deals.flatMap((d) => d.payments).filter((p) => p.status === "succeeded").reduce((s, p) => s + p.amount, 0);
  const collected = payments.reduce((s, p) => s + p.amount, 0);
  const paying = allClients.filter((c) => c.payments.length);
  const ltv = paying.length ? paying.reduce((s, c) => s + c.payments.reduce((a, p) => a + p.amount, 0), 0) / paying.length : 0;
  const objections = groupCount(appts.filter((a) => a.objection), (a) => a.objection!.trim().toLowerCase());
  const ltvBySource = new Map<string, { n: number; cash: number }>();
  for (const c of paying) { const k = c.lead ? PLATFORM_LABEL[c.lead.channel] : "Inconnue"; const r = ltvBySource.get(k) || { n: 0, cash: 0 }; r.n++; r.cash += c.payments.reduce((a, p) => a + p.amount, 0); ltvBySource.set(k, r); }
  const months = lastMonths(12).map((k) => ({ mois: monthLabel(k), contracte: dealsYear.filter((d) => monthKey(d.signedAt) === k).reduce((s, d) => s + d.amountContracted, 0), encaisse: payYear.filter((p) => monthKey(p.paidAt) === k).reduce((s, p) => s + p.amount, 0) }));
  const perCloser = users.map((u) => {
    const a = appts.filter((x) => x.closerId === u.id), sh = a.filter((x) => x.status === "SHOWED"), w = a.filter((x) => x.outcome === "WON");
    const d = deals.filter((x) => x.closerId === u.id);
    return { u, a: a.length, sh: sh.length, w: w.length, c: d.reduce((s, x) => s + x.amountContracted, 0) };
  });
  return (
    <>
      <PageHeader title="Closing" subtitle={label}>
        <div className="flex gap-1 text-xs">
          <Link href={`?range=${sp.range || "30"}`} className={cn("btn-ghost btn-sm", !sp.closer && "!bg-zinc-100")}>Tous</Link>
          {users.map((u) => <Link key={u.id} href={`?range=${sp.range || "30"}&closer=${u.id}`} className={cn("btn-ghost btn-sm", sp.closer === u.id && "!bg-zinc-100")}>{u.name}</Link>)}
        </div>
        <RangePicker base="/sales" current={sp.range} extra={sp.closer ? `&closer=${sp.closer}` : ""} />
      </PageHeader>
      <Grid cols={4}>
        <Stat label="RDV planifiés" value={appts.length} hint={`${appts.filter((a) => a.status === "CANCELED").length} annulés`} />
        <Stat label="Taux de présence" value={fmtPct(showedPast, past.length)} hint={`${showedPast} tenus / ${past.length} passés`} tone={pct(showedPast, past.length) < 60 ? "warn" : "good"} />
        <Stat highlight label="Taux de closing" value={fmtPct(won.length, showed.length)} hint={`${won.length} ventes · ${fmtPct(qualified.length, showed.length)} qualifiés`} />
        <Stat label="Panier moyen" value={eur(deals.length ? contracted / deals.length : 0)} />
        <Stat label="Cash contracté" value={eur(contracted)} hint={`${deals.length} ventes`} />
        <Stat label="Cash collecté (période)" value={eur(collected)} tone="good" />
        <Stat label="% encaissé sur les ventes" value={fmtPct(collectedOnDeals, contracted)} hint={`${eur(contracted - collectedOnDeals)} restant à encaisser`} />
        <Stat label="LTV moyenne client" value={eur(ltv)} hint={`sur ${paying.length} clients payants`} />
      </Grid>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Contracté vs collecté (12 mois)" className="lg:col-span-2"><BarC data={months} x="mois" series={[{ key: "contracte", label: "Contracté" }, { key: "encaisse", label: "Collecté", color: "#2f7a52" }]} /></Card>
        <Card title="Du RDV à la vente"><Funnel steps={[{ label: "Planifiés", value: appts.length }, { label: "Tenus", value: showed.length }, { label: "Qualifiés", value: qualified.length }, { label: "Signés", value: won.length }]} /></Card>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Objections les plus fréquentes">
          {objections.length ? objections.slice(0, 8).map(([k, v]) => <div key={k} className="mb-2"><div className="flex justify-between text-sm"><span className="capitalize">{k}</span><span>{v}</span></div><Bar value={v} max={objections[0][1]} tone="amber" /></div>) : <Empty>Renseigne l&apos;objection après chaque RDV (ou laisse l&apos;IA la détecter depuis Fathom)</Empty>}
        </Card>
        <Card title="LTV par source d'acquisition">
          {ltvBySource.size ? <table className="table"><thead><tr><th>Source</th><th>Clients</th><th>LTV</th><th>Total</th></tr></thead><tbody>
            {[...ltvBySource].sort((a, b) => b[1].cash / b[1].n - a[1].cash / a[1].n).map(([k, r]) => <tr key={k}><td>{k}</td><td>{r.n}</td><td className="font-semibold">{eur(r.cash / r.n)}</td><td>{eur(r.cash)}</td></tr>)}
          </tbody></table> : <Empty>—</Empty>}
          <Link href="/marketing/sources" className="mt-2 block text-xs text-indigo-600">Détail par lien / setter →</Link>
        </Card>
        <Card title="Par closer">
          <div className="overflow-x-auto"><table className="table"><thead><tr><th></th><th>RDV</th><th>Tenus</th><th>Closing</th><th>Contracté</th></tr></thead><tbody>
            {perCloser.map((r) => <tr key={r.u.id}><td className="font-medium">{r.u.name}</td><td>{r.a}</td><td>{r.sh}</td><td>{fmtPct(r.w, r.sh)}</td><td>{eur(r.c)}</td></tr>)}
          </tbody></table></div>
        </Card>
      </div>
    </>
  );
}
