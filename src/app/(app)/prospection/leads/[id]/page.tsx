import { PostLink } from "@/components/post-link";
import { videoHref } from "@/lib/post-link";
import Link from "next/link";
import { notFound } from "next/navigation";
import { shownAccounts } from "@/lib/integrations/social";
import { db } from "@/lib/db";
import { PageHeader, Card, Badge, Empty, Stat } from "@/components/ui";
import { Since } from "@/components/since";
import { fmtDuration } from "@/lib/duration";
import { Submit } from "@/components/forms";
import { saveLead, deleteLead, bookAppointment } from "@/app/actions/prospection";
import { LEAD_STATUS_LABEL, PLATFORM_LABEL, dateTimeFr, dateFr, eur, CHANNEL_OPTIONS } from "@/lib/utils";

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const lead = await db.lead.findUnique({
    where: { id },
    include: { events: { orderBy: { at: "asc" } }, setter: true, trackingLink: true, post: true, appointments: { include: { closer: true }, orderBy: { startAt: "desc" } }, deals: { include: { offer: true, payments: true } }, calls: true, submissions: { include: { form: true } }, client: true, _count: { select: { messages: true } } },
  });
  if (!lead) notFound();
  const [users, links, posts] = await Promise.all([
    db.user.findMany({ where: { active: true } }), db.trackingLink.findMany(),
    db.post.findMany({ where: { account: await shownAccounts() }, orderBy: { publishedAt: "desc" }, take: 60, include: { account: { select: { platform: true } } } }),
  ]);
  const paid = lead.deals.flatMap((d) => d.payments).filter((p) => p.status === "succeeded").reduce((s, p) => s + p.amount, 0);
  const contracted = lead.deals.reduce((s, d) => s + d.amountContracted, 0);
  const local = (d?: Date | null) => (d ? new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : "");
  return (
    <>
      <PageHeader title={lead.name} subtitle={`${PLATFORM_LABEL[lead.channel]} · ${lead.medium} · créé le ${dateFr(lead.createdAt)}`}>
        <Badge tone="indigo">{LEAD_STATUS_LABEL[lead.status]}</Badge>
        <Link href={`/prospection/inbox?lead=${lead.id}`} className="btn-ghost">💬 Conversation ({lead._count.messages})</Link>
        {lead.client && <Link href={`/delivery/${lead.client.id}`} className="btn">Fiche client →</Link>}
      </PageHeader>
      <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat highlight label="Payé" value={eur(paid)} hint={contracted ? `sur ${eur(contracted)} contractés` : "Aucune vente pour l'instant"} />
        <Stat label="Reste à encaisser" value={eur(Math.max(0, contracted - paid))} tone={contracted - paid > 0 ? "warn" : undefined} />
        <Stat label={lead.status === "NEW" && !lead.contactedAt ? "Non contacté depuis" : "Dans cette étape depuis"} value={<Since date={lead.status === "NEW" && !lead.contactedAt ? lead.createdAt : lead.stageChangedAt} warnAfterH={lead.status === "NEW" && !lead.contactedAt ? 24 : undefined} />} hint={LEAD_STATUS_LABEL[lead.status]} />
        <Stat label="Délai de premier contact" value={lead.contactedAt ? <Since date={lead.createdAt} until={lead.contactedAt} /> : "—"} hint={lead.contactedAt ? `contacté le ${dateTimeFr(lead.contactedAt)}` : "pas encore contacté"} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Informations" className="lg:col-span-2">
          <form action={saveLead} className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <input type="hidden" name="id" value={lead.id} />
            <div><label className="label">Nom</label><input name="name" defaultValue={lead.name} className="input" /></div>
            <div><label className="label">Email</label><input name="email" defaultValue={lead.email || ""} className="input" /></div>
            <div><label className="label">Téléphone</label><input name="phone" defaultValue={lead.phone || ""} className="input" /></div>
            <div><label className="label">Pseudo</label><input name="handle" defaultValue={lead.handle || ""} className="input" /></div>
            <div className="md:col-span-2"><label className="label">URL profil</label><input name="profileUrl" defaultValue={lead.profileUrl || ""} className="input" /></div>
            <div><label className="label">Canal</label><select name="channel" defaultValue={lead.channel} className="input">{[...CHANNEL_OPTIONS, ...(lead.channel === "LINKEDIN" ? ["LINKEDIN"] : [])].map((p) => <option key={p} value={p}>{PLATFORM_LABEL[p]}</option>)}</select></div>
            <div><label className="label">Emplacement</label><input name="medium" defaultValue={lead.medium} className="input" /></div>
            <div><label className="label">Statut</label><select name="status" defaultValue={lead.status} className="input">{Object.entries(LEAD_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
            <div><label className="label">Setter</label><select name="setterId" defaultValue={lead.setterId || ""} className="input"><option value="">—</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
            <div><label className="label">Lien de tracking</label><select name="trackingLinkId" defaultValue={lead.trackingLinkId || ""} className="input"><option value="">—</option>{links.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
            <div><label className="label">Post d&apos;origine</label><select name="postId" defaultValue={lead.postId || ""} className="input"><option value="">—</option>{posts.map((p) => <option key={p.id} value={p.id}>{PLATFORM_LABEL[p.account.platform]} · {dateFr(p.publishedAt)} · {(p.caption || p.format || "post").slice(0, 40)}</option>)}</select></div>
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
              {(lead.adName || lead.adId) && <li>Pub : <b>{lead.adName || lead.adId}</b>{lead.campaignName && <> · campagne {lead.campaignName}</>}</li>}
              {lead.post && <li>Post : <PostLink video={videoHref(lead.post, lead.channel)} url={lead.post.url} className="text-indigo-600 underline">{(lead.post.caption || "Voir le contenu").slice(0, 50)}</PostLink></li>}
              <li>Contacté : {dateTimeFr(lead.contactedAt)}</li>
              <li>A répondu : {dateTimeFr(lead.repliedAt)}</li>
              <li>Notre réponse : {dateTimeFr(lead.respondedAt)}</li>
              <li>Relances : {lead.followUpCount}</li>
              {lead.submissions.map((s) => <li key={s.id}>Formulaire : {s.form.title} ({dateFr(s.createdAt)})</li>)}
            </ul>
          </Card>
          <Card title="Historique des étapes">
            {lead.events.length ? (
              <ol className="relative space-y-3 border-l border-zinc-200 pl-4">
                {lead.events.map((e, i) => {
                  const next = lead.events[i + 1];
                  return (
                    <li key={e.id} className="text-[13px]">
                      <i className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full" style={{ background: next ? "var(--faint)" : "var(--pine)" }} aria-hidden="true" />
                      <div className="font-semibold">{LEAD_STATUS_LABEL[e.to] || e.to}</div>
                      <div className="text-[12px] text-muted">{dateTimeFr(e.at)} · {next ? `${fmtDuration(next.at.getTime() - e.at.getTime())} dans cette étape` : <Since date={e.at} prefix="en cours depuis " />}</div>
                    </li>
                  );
                })}
              </ol>
            ) : <Empty>—</Empty>}
            <div className="mt-3 border-t border-zinc-200 pt-2 text-[12.5px]">Dans le pipeline depuis <b><Since date={lead.createdAt} /></b></div>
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
