import Link from "next/link";
import { db } from "@/lib/db";
import { PageHeader, Card, Badge, Empty, Notice } from "@/components/ui";
import { Submit, AutoForm } from "@/components/forms";
import { updateAppointment, validateSaleAction, syncCalendlyAction, deleteAppointment } from "@/app/actions/sales";
import { getConfig } from "@/lib/config";
import { dateTimeFr, PLATFORM_LABEL, cn } from "@/lib/utils";

export default async function RdvPage({ searchParams }: { searchParams: Promise<{ view?: string; sale?: string; error?: string }> }) {
  const sp = await searchParams;
  const view = sp.view || "todo";
  const now = new Date();
  const where = view === "upcoming" ? { startAt: { gte: now } } : view === "todo" ? { startAt: { lt: now }, OR: [{ status: "SCHEDULED" as const }, { status: "SHOWED" as const, outcome: "PENDING" as const }] } : {};
  const [appts, users, offers, calendly] = await Promise.all([
    db.appointment.findMany({ where, include: { lead: { include: { trackingLink: true } }, closer: true, setter: true, deal: true }, orderBy: { startAt: view === "upcoming" ? "asc" : "desc" }, take: 200 }),
    db.user.findMany({ where: { active: true } }), db.offer.findMany({ where: { active: true } }), getConfig("CALENDLY_TOKEN"),
  ]);
  const saleAppt = sp.sale ? await db.appointment.findUnique({ where: { id: sp.sale }, include: { lead: true } }) : null;
  return (
    <>
      <PageHeader title="Rendez-vous" subtitle={calendly ? "Synchronisés automatiquement depuis Calendly" : "Connecte Calendly dans Réglages pour remonter les RDV automatiquement"}>
        {calendly && <form action={syncCalendlyAction}><Submit className="btn-ghost" pendingText="Synchro…">↻ Synchroniser Calendly</Submit></form>}
      </PageHeader>
      {sp.error && <Notice tone="red">{sp.error}</Notice>}
      {saleAppt && (
        <Card title={`✅ Valider la vente — ${saleAppt.lead.name}`} className="mb-4 !border-emerald-300">
          <form action={validateSaleAction} className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <input type="hidden" name="appointmentId" value={saleAppt.id} />
            <div><label className="label">Offre</label><select name="offerId" className="input" required>{offers.map((o) => <option key={o.id} value={o.id}>{o.name} — {o.price} €</option>)}</select>{!offers.length && <p className="text-xs text-red-600">Crée d&apos;abord une offre dans Réglages</p>}</div>
            <div><label className="label">Montant contracté (€)</label><input name="amount" type="number" step="0.01" required defaultValue={offers[0]?.price} className="input" /></div>
            <div><label className="label">Paiement en (fois)</label><input name="installments" type="number" min={1} defaultValue={1} className="input" /></div>
            <div><label className="label">Email du client</label><input name="email" type="email" defaultValue={saleAppt.lead.email || ""} required className="input" /></div>
            <div><label className="label">Closer</label><select name="closerId" defaultValue={saleAppt.closerId || ""} className="input"><option value="">—</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
            <div><label className="label">Responsable delivery</label><select name="ownerId" className="input"><option value="">—</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
            <label className="flex items-center gap-2 text-sm md:col-span-2"><input type="checkbox" name="sendEmails" defaultChecked /> Envoyer automatiquement le contrat + l&apos;email de bienvenue avec l&apos;accès à l&apos;espace client</label>
            <div className="flex gap-2 md:col-span-4"><Submit pendingText="Onboarding en cours…">Valider la vente & onboarder</Submit><Link href="/sales/rdv" className="btn-ghost">Annuler</Link></div>
          </form>
        </Card>
      )}
      <div className="mb-4 flex gap-1 rounded-lg bg-zinc-100 p-1 text-sm w-fit">
        {[["todo", "À compléter"], ["upcoming", "À venir"], ["all", "Tous"]].map(([k, l]) => <Link key={k} href={`?view=${k}`} className={cn("rounded-md px-3 py-1.5", view === k ? "bg-white/[0.05] font-medium shadow-sm" : "text-zinc-600")}>{l}</Link>)}
      </div>
      <Card>
        {appts.length ? <div className="overflow-x-auto"><table className="table"><thead><tr><th>Date</th><th>Prospect</th><th>Source</th><th>Closer</th><th>Tenu ?</th><th>Qualifié ?</th><th>Résultat</th><th>Objection</th><th></th></tr></thead><tbody>
          {appts.map((a) => (
            <tr key={a.id}>
              <td className="whitespace-nowrap">{dateTimeFr(a.startAt)}{a.meetingUrl && <a href={a.meetingUrl} target="_blank" className="block text-xs text-indigo-600">rejoindre ↗</a>}</td>
              <td><Link href={`/prospection/leads/${a.leadId}`} className="font-medium hover:underline">{a.lead.name}</Link><div className="text-xs text-zinc-400">{a.lead.email}</div></td>
              <td className="text-xs">{PLATFORM_LABEL[a.lead.channel]}{a.lead.trackingLink && ` · ${a.lead.trackingLink.name}`}{a.setter && <div className="text-zinc-400">setter : {a.setter.name}</div>}</td>
              <td><AutoForm action={updateAppointment}><input type="hidden" name="id" value={a.id} /><select name="closerId" defaultValue={a.closerId || ""} className="input !py-1 !text-xs"><option value="">—</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></AutoForm></td>
              <td><AutoForm action={updateAppointment}><input type="hidden" name="id" value={a.id} /><select name="status" defaultValue={a.status} className={cn("input !py-1 !text-xs", a.status === "SHOWED" && "!bg-emerald-50", a.status === "NO_SHOW" && "!bg-red-50")}><option value="SCHEDULED">Planifié</option><option value="SHOWED">Tenu</option><option value="NO_SHOW">No-show</option><option value="CANCELED">Annulé</option></select></AutoForm></td>
              <td><AutoForm action={updateAppointment}><input type="hidden" name="id" value={a.id} /><select name="qualified" defaultValue={a.qualified === null ? "na" : a.qualified ? "yes" : "no"} className="input !py-1 !text-xs"><option value="na">—</option><option value="yes">Oui</option><option value="no">Non</option></select></AutoForm></td>
              <td>
                {a.outcome === "WON" ? <Badge tone="green">Signé ✓</Badge> : (
                  <div className="flex items-center gap-1">
                    <Link href={`?view=${view}&sale=${a.id}`} className="btn btn-sm !bg-emerald-600">Signé</Link>
                    <AutoForm action={updateAppointment}><input type="hidden" name="id" value={a.id} /><select name="outcome" defaultValue={a.outcome} className={cn("input !py-1 !text-xs", a.outcome === "LOST" && "!bg-red-50")}><option value="PENDING">En attente</option><option value="LOST">Perdu</option></select></AutoForm>
                  </div>
                )}
              </td>
              <td><form action={updateAppointment} className="flex gap-1"><input type="hidden" name="id" value={a.id} /><input name="objection" defaultValue={a.objection || ""} placeholder="prix, timing…" className="input !py-1 !text-xs" /><button className="btn-ghost btn-sm">✓</button></form></td>
              <td><form action={deleteAppointment.bind(null, a.id)}><Submit className="btn-danger" confirm="Supprimer ce RDV ?">✕</Submit></form></td>
            </tr>
          ))}
        </tbody></table></div> : <Empty>{view === "todo" ? "Tous les RDV passés sont renseignés 👌" : "Aucun RDV"}</Empty>}
      </Card>
    </>
  );
}
