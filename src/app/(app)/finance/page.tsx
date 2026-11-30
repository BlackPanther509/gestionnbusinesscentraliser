import { db } from "@/lib/db";
import { PageHeader, Card, Stat, Grid, RangePicker, Empty } from "@/components/ui";
import { BarC, PieC } from "@/components/charts";
import { eur, rangeFrom, fmtPct } from "@/lib/utils";
import { lastMonths, monthKey, monthLabel } from "@/lib/metrics";

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range } = await searchParams;
  const { from, label } = rangeFrom(range || "30");
  const year = new Date(); year.setMonth(year.getMonth() - 11); year.setDate(1); year.setHours(0, 0, 0, 0);
  const [tx, txYear, pay, payYear, accounts, deals] = await Promise.all([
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
        <Stat label="Dépenses pub" value={eur(byCat.get("Publicité") || 0)} />
        <Stat label="Abonnements & logiciels" value={eur(byCat.get("Logiciels & abonnements") || 0)} />
        <Stat label="Prestataires & salaires" value={eur((byCat.get("Prestataires & freelances") || 0) + (byCat.get("Salaires & commissions") || 0))} />
      </Grid>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Entrées, sorties, résultat (12 mois)" className="lg:col-span-2"><BarC data={months} x="mois" series={[{ key: "entrees", label: "Entrées", color: "#2f7a52" }, { key: "sorties", label: "Sorties", color: "#c8431f" }, { key: "resultat", label: "Résultat", color: "#d7a91b" }]} /></Card>
        <Card title="Dépenses par catégorie">{byCat.size ? <PieC data={[...byCat].map(([name, value]) => ({ name, value: Math.round(value) }))} height={280} /> : <Empty>Aucune dépense</Empty>}</Card>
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
