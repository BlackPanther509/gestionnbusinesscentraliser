import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { PageHeader, Card, Badge, Empty } from "@/components/ui";
import { Submit } from "@/components/forms";
import { saveLead, deleteLead, bookAppointment } from "@/app/actions/prospection";
import { LEAD_STATUS_LABEL, PLATFORM_LABEL, dateTimeFr, dateFr, eur } from "@/lib/utils";

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const lead = await db.lead.findUnique({
    where: { id },
    include: { setter: true, trackingLink: true, post: true, appointments: { include: { closer: true }, orderBy: { startAt: "desc" } }, deals: { include: { offer: true, payments: true } }, calls: true, submissions: { include: { form: true } }, client: true, _count: { select: { messages: true } } },
  });
  if (!lead) notFound();
  const [users, links] = await Promise.all([db.user.findMany({ where: { active: true } }), db.trackingLink.findMany()]);
  const local = (d?: Date | null) => (d ? new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : "");
  return (
    <>
      <PageHeader title={lead.name} subtitle={`${PLATFORM_LABEL[lead.channel]} · ${lead.medium} · créé le ${dateFr(lead.createdAt)}`}>
        <Badge tone="indigo">{LEAD_STATUS_LABEL[lead.status]}</Badge>
        <Link href={`/prospection/inbox?lead=${lead.id}`} className="btn-ghost">💬 Conversation ({lead._count.messages})</Link>
        {lead.client && <Link href={`/delivery/${lead.client.id}`} className="btn">Fiche client →</Link>}
      </PageHeader>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Informations" className="lg:col-span-2">
          <form action={saveLead} className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <input type="hidden" name="id" value={lead.id} />
            <div><label className="label">Nom</label><input name="name" defaultValue={lead.name} className="input" /></div>
            <div><label className="label">Email</label><input name="email" defaultValue={lead.email || ""} className="input" /></div>
            <div><label className="label">Téléphone</label><input name="phone" defaultValue={lead.phone || ""} className="input" /></div>
            <div><label className="label">Pseudo</label><input name="handle" defaultValue={lead.handle || ""} className="input" /></div>
            <div className="md:col-span-2"><label className="label">URL profil</label><input name="profileUrl" defaultValue={lead.profileUrl || ""} className="input" /></div>
            <div><label className="label">Canal</label><select name="channel" defaultValue={lead.channel} className="input">{Object.keys(PLATFORM_LABEL).map((p) => <option key={p} value={p}>{PLATFORM_LABEL[p]}</option>)}</select></div>
            <div><label className="label">Emplacement</label><input name="medium" defaultValue={lead.medium} className="input" /></div>
            <div><label className="label">Statut</label><select name="status" defaultValue={lead.status} className="input">{Object.entries(LEAD_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
            <div><label className="label">Setter</label><select name="setterId" defaultValue={lead.setterId || ""} className="input"><option value="">—</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
            <div><label className="label">Lien de tracking</label><select name="trackingLinkId" defaultValue={lead.trackingLinkId || ""} className="input"><option value="">—</option>{links.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
            <div><label className="label">Prochaine relance</label><input type="datetime-local" name="nextFollowUpAt" defaultValue={local(lead.nextFollowUpAt)} className="input" /></div>
            <div className="md:col-span-3"><label className="label">Accroche</label><input name="hook" defaultValue={lead.hook || ""} className="input" /></div>
            <div className="md:col-span-2"><label className="label">Notes</label><textarea name="notes" defaultValue={lead.notes || ""} rows={3} className="input" /></div>
            <div><label className="label">Raison de perte</label><input name="lostReason" defaultValue={lead.lostReason || ""} className="input" /></div>
            <div className="flex gap-2 md:col-span-3"><Submit>Enregistrer</Submit></div>
          </form>
          <form action={deleteLead.bind(null, lead.id)} className="mt-3"><Submit className="btn-danger" confirm="Supprimer ce lead et son historique ?">Supprimer le lead</Submit></form>
        </Card>
        <div className="space-y-4">
          <Card title="Parcours">
            <ul className="space-y-1.5 text-sm">
              <li>Source : <b>{PLATFORM_LABEL[lead.channel]}</b> {lead.trackingLink && <>via <b>{lead.trackingLink.name}</b></>}</li>
              {lead.post && <li>Post : <a href={lead.post.url || "#"} className="text-indigo-600 underline" target="_blank">{(lead.post.caption || "").slice(0, 50)}</a></li>}
              <li>Contacté : {dateTimeFr(lead.contactedAt)}</li>
              <li>A répondu : {dateTimeFr(lead.repliedAt)}</li>
              <li>Notre réponse : {dateTimeFr(lead.respondedAt)}</li>
              <li>Relances : {lead.followUpCount}</li>
              {lead.submissions.map((s) => <li key={s.id}>Formulaire : {s.form.title} ({dateFr(s.createdAt)})</li>)}
            </ul>
          </Card>
          <Card title="Rendez-vous">
            {lead.appointments.map((a) => <div key={a.id} className="mb-2 text-sm"><b>{dateTimeFr(a.startAt)}</b> · {a.status} · {a.outcome} {a.closer && `· ${a.closer.name}`}</div>)}
            <form action={bookAppointment} className="mt-2 space-y-2 border-t border-zinc-100 pt-3">
              <input type="hidden" name="leadId" value={lead.id} />
              <input type="datetime-local" name="startAt" required className="input" />
              <select name="closerId" className="input"><option value="">Closer</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
              <input name="meetingUrl" placeholder="Lien visio" className="input" />
              <Submit className="btn-ghost">+ Planifier un RDV</Submit>
            </form>
          </Card>
          <Card title="Ventes & appels">
            {lead.deals.length || lead.calls.length ? <ul className="space-y-1 text-sm">
              {lead.deals.map((d) => <li key={d.id}>💰 {d.offer?.name || "Vente"} — {eur(d.amountContracted)} ({eur(d.payments.reduce((s, p) => s + p.amount, 0))} encaissés)</li>)}
              {lead.calls.map((c) => <li key={c.id}><Link className="text-indigo-600 underline" href={`/sales/appels/${c.id}`}>📞 {c.title}</Link> {c.aiScore != null && <Badge>{c.aiScore}/10</Badge>}</li>)}
            </ul> : <Empty>—</Empty>}
          </Card>
        </div>
      </div>
    </>
  );
}
