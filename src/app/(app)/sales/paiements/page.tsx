import Link from "next/link";
import { db } from "@/lib/db";
import { PageHeader, Card, Badge, Empty, Notice, Stat, Grid, RangePicker } from "@/components/ui";
import { Submit, AutoForm, CopyField } from "@/components/forms";
import { addPayment, importStripeAction, linkPayment, deletePayment, createPaymentLinkAction, deactivatePaymentLinkAction } from "@/app/actions/sales";
import { getConfig } from "@/lib/config";
import { eur, dateFr, rangeFrom } from "@/lib/utils";

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ range?: string; error?: string; notice?: string }> }) {
  const sp = await searchParams;
  const { from, label } = rangeFrom(sp.range || "90");
  const [links, offers, openLeads, payments, deals, stripe] = await Promise.all([
    db.paymentLink.findMany({ where: { active: true }, orderBy: { createdAt: "desc" }, take: 30 }),
    db.offer.findMany({ where: { active: true }, orderBy: { price: "desc" } }),
    db.lead.findMany({ where: { status: { in: ["BOOKED", "CONVERSATION", "REPLIED", "WON"] } }, orderBy: { updatedAt: "desc" }, take: 80, select: { id: true, name: true } }),
    db.payment.findMany({ where: { paidAt: { gte: from } }, include: { client: true, deal: { include: { lead: true, offer: true } }, commissions: true }, orderBy: { paidAt: "desc" } }),
    db.deal.findMany({ include: { lead: true, offer: true }, orderBy: { signedAt: "desc" } }),
    getConfig("STRIPE_SECRET_KEY"),
  ]);
  const ok = payments.filter((p) => p.status === "succeeded");
  return (
    <>
      <PageHeader title="Paiements" subtitle={`${stripe ? "Stripe connecté — chaque paiement remonte en temps réel et calcule les commissions." : "Connecte Stripe dans Réglages pour automatiser."} · ${label}`}>
        <RangePicker base="/sales/paiements" current={sp.range || "90"} />
        {stripe && <form action={importStripeAction}><Submit className="btn-ghost" pendingText="Import…">Importer l&apos;historique Stripe (12 mois)</Submit></form>}
      </PageHeader>
      {sp.error && <Notice tone="red">{sp.error}</Notice>}
      {sp.notice && <Notice tone="green">{sp.notice}</Notice>}
      {stripe && (
        <div className="mb-4 grid gap-4 lg:grid-cols-5">
          <Card title="Créer un lien de paiement" className="lg:col-span-2">
            <form action={createPaymentLinkAction} className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><label className="label">Offre (remplit le nom et le prix)</label><select name="offerId" className="input"><option value="">— montant libre —</option>{offers.map((o) => <option key={o.id} value={o.id}>{o.name} · {eur(o.price)}</option>)}</select></div>
              <div className="col-span-2"><label className="label">Nom affiché au client</label><input name="name" className="input" placeholder="Accompagnement 90 jours" /></div>
              <div><label className="label">Montant total (€)</label><input name="amount" inputMode="decimal" className="input" placeholder="vide = prix de l'offre" /></div>
              <div><label className="label">En combien de fois</label><select name="installments" className="input">{[1, 2, 3, 4, 6, 10, 12].map((x) => <option key={x} value={x}>{x === 1 ? "1 fois" : `${x} mensualités`}</option>)}</select></div>
              <div className="col-span-2"><label className="label">Pour quel prospect (rattache le paiement automatiquement)</label><select name="leadId" className="input"><option value="">— aucun —</option>{openLeads.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
              <div className="col-span-2"><Submit className="btn btn--primary w-full" pendingText="Création sur Stripe…">Créer le lien</Submit></div>
            </form>
          </Card>
          <Card title="Liens de paiement actifs" className="lg:col-span-3">
            {links.length ? <ul className="space-y-3">{links.map((l) => (
              <li key={l.id} className="rounded-[16px] border border-zinc-200 p-3">
                <div className="mb-2 flex items-center justify-between gap-2"><span className="text-[13.5px] font-semibold">{l.name}</span><span className="text-[13px] font-semibold tabular-nums">{eur(l.amount)}{l.installments > 1 ? ` · ${l.installments} × ${eur(l.amount / l.installments)}` : ""}</span></div>
                <CopyField value={l.url} />
                <div className="mt-2 flex items-center justify-between text-[12px] text-muted"><span>Créé le {dateFr(l.createdAt)}</span><form action={deactivatePaymentLinkAction.bind(null, l.id)}><Submit className="btn-ghost btn-sm" confirm="Désactiver ce lien ? Il ne pourra plus être payé.">Désactiver</Submit></form></div>
              </li>
            ))}</ul> : <Empty>Aucun lien pour l&apos;instant. Crée-en un et envoie-le à ton prospect en fin d&apos;appel : le paiement remonte ici tout seul.</Empty>}
          </Card>
        </div>
      )}
      <Grid cols={4}>
        <Stat label="Encaissé" value={eur(ok.reduce((s, p) => s + p.amount, 0))} tone="good" />
        <Stat label="Paiements" value={ok.length} />
        <Stat label="Non rattachés à une vente" value={ok.filter((p) => !p.dealId).length} tone={ok.some((p) => !p.dealId) ? "warn" : undefined} hint="rattache-les pour les commissions" />
        <Stat label="Remboursés" value={payments.filter((p) => p.status === "refunded").length} />
      </Grid>
      <Card title="Ajouter un paiement manuel (virement, espèces…)" className="mt-4">
        <form action={addPayment} className="grid grid-cols-2 gap-2 md:grid-cols-6">
          <input name="amount" type="number" step="0.01" placeholder="Montant €" required className="input" />
          <input name="paidAt" type="date" className="input" />
          <input name="email" placeholder="Email client" className="input" />
          <select name="dealId" className="input md:col-span-2"><option value="">Rattacher à une vente…</option>{deals.map((d) => <option key={d.id} value={d.id}>{d.lead.name} — {d.offer?.name || ""} ({eur(d.amountContracted)})</option>)}</select>
          <Submit>Ajouter</Submit>
          <input name="description" placeholder="Description" className="input col-span-2 md:col-span-6" />
        </form>
      </Card>
      <Card className="mt-4">
        {payments.length ? <div className="overflow-x-auto"><table className="table"><thead><tr><th>Date</th><th>Montant</th><th>Source</th><th>Payeur</th><th>Vente rattachée</th><th>Commissions</th><th></th></tr></thead><tbody>
          {payments.map((p) => (
            <tr key={p.id}>
              <td className="whitespace-nowrap">{dateFr(p.paidAt)}</td>
              <td className="font-semibold">{eur(p.amount, 2)} {p.status !== "succeeded" && <Badge tone="red">{p.status}</Badge>}</td>
              <td><Badge tone={p.source === "STRIPE" ? "indigo" : "gray"}>{p.source}</Badge></td>
              <td className="text-xs">{p.client ? <Link className="font-medium text-zinc-900 hover:underline" href={`/delivery/${p.client.id}`}>{p.client.name}</Link> : p.email}<div className="text-zinc-400">{p.description}</div></td>
              <td><AutoForm action={linkPayment}><input type="hidden" name="id" value={p.id} /><select name="dealId" defaultValue={p.dealId || ""} className="input !py-1 !text-xs !w-56"><option value="">— non rattaché</option>{deals.map((d) => <option key={d.id} value={d.id}>{d.lead.name} — {d.offer?.name || ""}</option>)}</select></AutoForm></td>
              <td className="text-xs">{eur(p.commissions.reduce((s, c) => s + c.amount, 0), 2)}</td>
              <td><form action={deletePayment.bind(null, p.id)}><Submit className="btn-danger" confirm="Supprimer ce paiement ?">✕</Submit></form></td>
            </tr>
          ))}
        </tbody></table></div> : <Empty>Aucun paiement sur la période</Empty>}
      </Card>
    </>
  );
}
