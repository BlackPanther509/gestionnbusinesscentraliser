import { PostLink } from "@/components/post-link";
import Link from "next/link";
import { db } from "@/lib/db";
import { acquisition } from "@/lib/acquisition";
import { PageHeader, Card, Stat, Grid, RangePicker, Empty, Badge } from "@/components/ui";
import { BarC, PieC } from "@/components/charts";
import { eur, rangeFrom, fmtPct, PLATFORM_LABEL, dateFr } from "@/lib/utils";
import { lastMonths, monthKey, monthLabel } from "@/lib/metrics";

const m = (v: number | null) => (v === null ? "—" : eur(v));

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range } = await searchParams;
  const { from, label } = rangeFrom(range || "30");
  const year = new Date(); year.setMonth(year.getMonth() - 11); year.setDate(1); year.setHours(0, 0, 0, 0);
  const [acq, tx, txYear, pay, payYear, accounts, deals] = await Promise.all([
    acquisition(from),
    db.transaction.findMany({ where: { date: { gte: from } } }),
    db.transaction.findMany({ where: { date: { gte: year } } }),
    db.payment.findMany({ where: { paidAt: { gte: from }, status: "succeeded" } }),
    db.payment.findMany({ where: { paidAt: { gte: year }, status: "succeeded" } }),
    db.bankAccount.findMany(),
    db.deal.findMany({ include: { payments: true } }),
  ]);
  const hasBank = txYear.length > 0;
  const out = tx.filter((t) => t.amount < 0 && t.category !== "Transfert interne");
  const inBank = tx.filter((t) => t.amount > 0 && t.category !== "Transfert interne").reduce((s, t) => s + t.amount, 0);
  const cashIn = hasBank ? inBank : pay.reduce((s, p) => s + p.amount, 0);
  const spent = out.reduce((s, t) => s - t.amount, 0);
  const byCat = new Map<string, number>();
  out.forEach((t) => byCat.set(t.category || "Non catégorisé", (byCat.get(t.category || "Non catégorisé") || 0) - t.amount));
  const months = lastMonths(12).map((k) => {
    const inc = hasBank ? txYear.filter((t) => monthKey(t.date) === k && t.amount > 0 && t.category !== "Transfert interne").reduce((s, t) => s + t.amount, 0) : payYear.filter((p) => monthKey(p.paidAt) === k).reduce((s, p) => s + p.amount, 0);
    const exp = txYear.filter((t) => monthKey(t.date) === k && t.amount < 0 && t.category !== "Transfert interne").reduce((s, t) => s - t.amount, 0);
    return { mois: monthLabel(k), entrees: inc, sorties: exp, resultat: inc - exp };
  });
  const receivable = deals.reduce((s, d) => s + Math.max(0, d.amountContracted - d.payments.filter((p) => p.status === "succeeded").reduce((a, p) => a + p.amount, 0)), 0);
  const balance = accounts.reduce((s, a) => s + (a.balance || 0), 0);
  const burn = months.slice(-3).reduce((s, m) => s + m.sorties, 0) / 3;
  return (
    <>
      <PageHeader title="Rentabilité" subtitle={`${hasBank ? "Basé sur tes comptes bancaires" : "Basé sur les paiements (connecte ta banque pour les dépenses)"} · ${label}`}>
        <RangePicker base="/finance" current={range || "30"} />
      </PageHeader>
      <Grid cols={4}>
        <Stat label="Cash encaissé" value={eur(cashIn)} tone="good" />
        <Stat label="Dépenses" value={eur(spent)} tone="bad" />
        <Stat label="Résultat net" value={eur(cashIn - spent)} hint={`marge ${fmtPct(cashIn - spent, cashIn)}`} tone={cashIn - spent >= 0 ? "good" : "bad"} />
        <Stat label="Trésorerie (banques)" value={accounts.length ? eur(balance) : "—"} hint={burn ? `≈ ${(balance / burn).toFixed(1)} mois de runway` : undefined} />
        <Stat label="Reste à encaisser (ventes signées)" value={eur(receivable)} />
        <Stat label="Dépenses pub" value={eur(acq.spend)} hint={acq.spendSource || undefined} />
        <Stat label="Abonnements & logiciels" value={eur(byCat.get("Logiciels & abonnements") || 0)} />
        <Stat label="Prestataires & salaires" value={eur((byCat.get("Prestataires & freelances") || 0) + (byCat.get("Salaires & commissions") || 0))} />
      </Grid>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Entrées, sorties, résultat (12 mois)" className="lg:col-span-2"><BarC data={months} x="mois" series={[{ key: "entrees", label: "Entrées", color: "#2f7a52" }, { key: "sorties", label: "Sorties", color: "#c8431f" }, { key: "resultat", label: "Résultat", color: "#d7a91b" }]} /></Card>
        <Card title="Dépenses par catégorie">{byCat.size ? <PieC data={[...byCat].map(([name, value]) => ({ name, value: Math.round(value) }))} height={280} /> : <Empty>Aucune dépense</Empty>}</Card>
      </div>

      <div className="head mt-8 !mb-4"><div className="head__lead"><div><h2 className="head__title !text-[26px]">Rentabilité de l&apos;acquisition</h2><p className="mt-1.5 text-[13px] text-muted">Combien coûte chaque étape et combien rapporte chaque canal · leads créés sur la période, encaissements de la période</p></div></div><div className="head__actions"><Link href="/marketing/ads" className="btn">Détail Ads →</Link></div></div>
      <Grid cols={6}>
        <Stat highlight label="Coût par lead" value={m(acq.unit.cpl)} hint={`${acq.ads.leads} leads pub`} />
        <Stat label="Coût par RDV" value={m(acq.unit.perBooked)} hint={`${acq.ads.booked} RDV`} />
        <Stat label="Coût par appel tenu" value={m(acq.unit.perShowed)} hint={`${acq.ads.showed} appels`} />
        <Stat label="CAC" value={m(acq.unit.cac)} hint={`${acq.ads.won} client(s)`} />
        <Stat label="Encaissé via pub" value={eur(acq.ads.cash)} tone={acq.ads.cash >= acq.spend && acq.spend ? "good" : acq.spend ? "bad" : undefined} />
        <Stat label="ROAS" value={acq.unit.roas === null ? "—" : `${acq.unit.roas.toFixed(2)}×`} tone={acq.unit.roas === null ? undefined : acq.unit.roas >= 1 ? "good" : "bad"} />
      </Grid>
      <Card title="€ gagnés par canal" className="mt-4">
        {acq.byChannel.length ? (
          <div className="overflow-x-auto"><table className="table"><thead><tr><th>Canal</th><th>Dépense</th><th>Leads</th><th>RDV</th><th>Tenus</th><th>Ventes</th><th>Contracté</th><th>Encaissé</th><th>CPL</th><th>CAC</th><th>Rentabilité</th></tr></thead><tbody>
            {acq.byChannel.map((r) => (
              <tr key={r.key}><td className="font-medium">{r.key}</td><td>{r.spend ? eur(r.spend) : "—"}</td><td>{r.leads}</td><td>{r.booked}</td><td>{r.showed}</td><td>{r.won}</td><td>{eur(r.contracted)}</td><td className="font-semibold">{eur(r.cash)}</td><td>{r.spend && r.leads ? eur(r.spend / r.leads) : "—"}</td><td>{r.spend && r.won ? eur(r.spend / r.won) : "—"}</td><td>{r.spend ? <Badge tone={r.cash >= r.spend ? "green" : "red"}>{eur(r.cash - r.spend)}</Badge> : <Badge tone="green">organique</Badge>}</td></tr>
            ))}
          </tbody></table></div>
        ) : <Empty>Aucun lead ni encaissement sur la période.</Empty>}
      </Card>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Créas pub qui font signer">
          {acq.topCreatives.length ? (
            <table className="table"><thead><tr><th>Créa</th><th>Dépense</th><th>Leads</th><th>Ventes</th><th>Encaissé</th></tr></thead><tbody>
              {acq.topCreatives.slice(0, 6).map((c) => <tr key={c.adId}><td className="max-w-[220px] truncate font-medium">{c.name}</td><td>{eur(c.spend)}</td><td>{c.leads}</td><td>{c.won}</td><td className="font-semibold">{eur(c.cash)}</td></tr>)}
            </tbody></table>
          ) : <Empty>Connecte Ads Manager dans les réglages pour voir tes créas.</Empty>}
        </Card>
        <Card title="Contenus organiques qui font signer">
          {acq.topContent.length ? (
            <table className="table"><thead><tr><th>Contenu</th><th>Vues</th><th>Leads</th><th>Ventes</th><th>Encaissé</th></tr></thead><tbody>
              {acq.topContent.slice(0, 6).map((c) => <tr key={c.id}><td className="max-w-[220px] truncate font-medium"><PostLink video={c.video} url={c.url} className="hover:underline">{c.caption?.slice(0, 60) || c.format || "Post"}</PostLink><div className="text-[11.5px] font-normal text-muted">{PLATFORM_LABEL[c.platform]} · {dateFr(c.publishedAt)}</div></td><td>{c.views}</td><td>{c.leads}</td><td>{c.won}</td><td className="font-semibold">{eur(c.cash)}</td></tr>)}
            </tbody></table>
          ) : <Empty>Relie les leads à un post (fiche lead → « Post d&apos;origine ») pour voir quels contenus signent.</Empty>}
        </Card>
      </div>
      <Card title="Compte de résultat simplifié" className="mt-4">
        <table className="table"><tbody>
          <tr><td className="font-medium">Chiffre d&apos;affaires encaissé</td><td className="text-right font-semibold text-emerald-600">{eur(cashIn)}</td></tr>
          {[...byCat].sort((a, b) => b[1] - a[1]).map(([k, v]) => <tr key={k}><td className="pl-6 text-zinc-600">− {k}</td><td className="text-right">{eur(v)}</td></tr>)}
          <tr><td className="font-semibold">Résultat</td><td className="text-right text-lg font-semibold">{eur(cashIn - spent)}</td></tr>
        </tbody></table>
      </Card>
    </>
  );
}
