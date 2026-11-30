import { db } from "@/lib/db";
import { PageHeader, Card, Badge, Empty, Stat, Grid } from "@/components/ui";
import { Submit } from "@/components/forms";
import { setCommissionPaid, payAllCommissions } from "@/app/actions/sales";
import { requireUser } from "@/lib/auth";
import { eur, dateFr } from "@/lib/utils";

export default async function CommissionsPage() {
  const me = await requireUser();
  const where = me.role === "ADMIN" ? {} : { userId: me.id };
  const comms = await db.commission.findMany({ where, include: { user: true, payment: { include: { deal: { include: { lead: true, offer: true } } } } }, orderBy: { payment: { paidAt: "desc" } } });
  const byUser = new Map<string, { name: string; due: number; paid: number }>();
  for (const c of comms) { const r = byUser.get(c.userId) || { name: c.user.name, due: 0, paid: 0 }; if (c.status === "DUE") r.due += c.amount; else r.paid += c.amount; byUser.set(c.userId, r); }
  return (
    <>
      <PageHeader title="Commissions" subtitle="Calculées automatiquement à chaque paiement encaissé, selon les taux setter / closer de chaque membre (Réglages → Équipe)." />
      <Grid cols={4}>
        <Stat label="À verser" value={eur([...byUser.values()].reduce((s, r) => s + r.due, 0), 2)} tone="warn" />
        <Stat label="Déjà versé" value={eur([...byUser.values()].reduce((s, r) => s + r.paid, 0), 2)} />
      </Grid>
      <Card title="Par membre" className="mt-4">
        {byUser.size ? <table className="table"><thead><tr><th>Membre</th><th>À verser</th><th>Versé</th><th></th></tr></thead><tbody>
          {[...byUser].map(([id, r]) => <tr key={id}><td className="font-medium">{r.name}</td><td className="font-semibold text-amber-600">{eur(r.due, 2)}</td><td>{eur(r.paid, 2)}</td><td>{me.role === "ADMIN" && r.due > 0 && <form action={payAllCommissions.bind(null, id)}><Submit className="btn-ghost btn-sm" confirm={`Marquer ${eur(r.due, 2)} comme versés à ${r.name} ?`}>Tout marquer versé</Submit></form>}</td></tr>)}
        </tbody></table> : <Empty>Aucune commission. Définis les taux dans Réglages → Équipe.</Empty>}
      </Card>
      <Card title="Détail" className="mt-4">
        {comms.length ? <table className="table"><thead><tr><th>Paiement</th><th>Client</th><th>Membre</th><th>Rôle</th><th>Taux</th><th>Commission</th><th>Statut</th></tr></thead><tbody>
          {comms.map((c) => (
            <tr key={c.id}><td>{dateFr(c.payment.paidAt)} · {eur(c.payment.amount)}</td><td>{c.payment.deal?.lead.name}</td><td>{c.user.name}</td><td>{c.role}</td><td>{c.rate} %</td><td className="font-semibold">{eur(c.amount, 2)}</td>
              <td>{me.role === "ADMIN" ? <form action={setCommissionPaid.bind(null, c.id, c.status !== "PAID")}><Submit className="btn-ghost btn-sm">{c.status === "PAID" ? <Badge tone="green">Versée ✓</Badge> : <Badge tone="amber">À verser</Badge>}</Submit></form> : <Badge tone={c.status === "PAID" ? "green" : "amber"}>{c.status}</Badge>}</td></tr>
          ))}
        </tbody></table> : <Empty>—</Empty>}
      </Card>
    </>
  );
}
