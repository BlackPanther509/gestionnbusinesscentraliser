import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { PageHeader, Card, Stat, Grid, Health, Badge, Empty, Notice, Bar } from "@/components/ui";
import { Submit, CopyField } from "@/components/forms";
import { updateClient, addSession, deleteSession, addMilestone, toggleMilestone, deleteMilestone, answerRequest, addDocument, deleteDocument, resendOnboarding, deleteClient } from "@/app/actions/delivery";
import { saveTask, setTaskStatus, deleteTask } from "@/app/actions/savoir";
import { clientHealth } from "@/lib/business";
import { appUrl } from "@/lib/config";
import { dateFr, dateTimeFr, eur, STAGES } from "@/lib/utils";

export default async function ClientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const c = await db.client.findUnique({
    where: { id },
    include: {
      offer: true, owner: true, deal: { include: { closer: true, setter: true } }, payments: { orderBy: { paidAt: "desc" } },
      sessions: { orderBy: { date: "desc" }, include: { user: true } }, milestones: { orderBy: { order: "asc" } }, requests: { orderBy: { createdAt: "desc" } },
      documents: true, tasks: { orderBy: [{ status: "asc" }, { dueDate: "asc" }], include: { assignee: true } }, calls: { orderBy: { startedAt: "desc" } }, lead: true,
    },
  });
  if (!c) notFound();
  const [users, offers] = await Promise.all([db.user.findMany({ where: { active: true } }), db.offer.findMany()]);
  const h = clientHealth(c);
  const paid = c.payments.filter((p) => p.status === "succeeded").reduce((s, p) => s + p.amount, 0);
  const portal = `${appUrl()}/portail/${c.portalToken}`;
  const iso = (d?: Date | null) => (d ? d.toISOString().slice(0, 10) : "");
  return (
    <>
      <PageHeader title={c.name} subtitle={`${c.offer?.name || "Sans offre"} · du ${dateFr(c.startDate)} au ${dateFr(c.endDate)} · ${c.owner?.name || "sans responsable"}`}>
        <Link href="/delivery" className="btn-ghost">← Projets</Link>
        <a href={`/portail/${c.portalToken}`} target="_blank" className="btn-ghost">👁 Aperçu portail client</a>
        <form action={resendOnboarding.bind(null, c.id)}><Submit className="btn" pendingText="Envoi…">✉️ {c.welcomeSentAt ? "Renvoyer" : "Envoyer"} l&apos;email de bienvenue</Submit></form>
      </PageHeader>
      {sp.notice && <Notice tone="green">{sp.notice}</Notice>}
      <Grid cols={5}>
        <div className="card !p-4"><div className="text-xs text-zinc-500">Santé</div><div className="mt-1"><Health score={h.score} /></div>{h.issues.map((i) => <div key={i} className="mt-1 text-[11px] text-red-600">• {i}</div>)}</div>
        <Stat label="Avancement" value={`${Math.round(h.progress * 100)} %`} hint={`${Math.round(h.timeRatio * 100)} % du temps écoulé`} />
        <Stat label="Heures de suivi restantes" value={`${h.hoursLeft.toFixed(1)} h`} hint={`${h.hoursUsed.toFixed(1)} h / ${c.hoursIncluded} h`} />
        <Stat label="Encaissé" value={eur(paid)} hint={c.deal ? `sur ${eur(c.deal.amountContracted)} contractés` : undefined} />
        <Stat label="Dernier échange" value={`${h.daysSilent} j`} tone={h.daysSilent > 14 ? "bad" : "good"} />
      </Grid>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card title="Parcours / étapes" action={<span className="text-xs text-zinc-500">visible par le client</span>}>
            <div className="mb-3"><Bar value={h.progress} max={1} tone="green" /></div>
            <ul className="space-y-1.5">{c.milestones.map((m) => (
              <li key={m.id} className="flex items-center gap-2 text-sm">
                <form action={toggleMilestone.bind(null, m.id)}><button className={m.done ? "text-emerald-600" : "text-zinc-300"}>{m.done ? "☑" : "☐"}</button></form>
                <span className={m.done ? "text-zinc-400 line-through" : ""}>{m.title}</span>{m.dueDate && <span className="text-xs text-zinc-400">· {dateFr(m.dueDate)}</span>}
                <form action={deleteMilestone.bind(null, m.id)} className="ml-auto"><button className="text-xs text-zinc-300 hover:text-red-500">✕</button></form>
              </li>
            ))}</ul>
            <form action={addMilestone} className="mt-3 flex gap-2"><input type="hidden" name="clientId" value={c.id} /><input name="title" placeholder="Nouvelle étape" required className="input" /><input name="dueDate" type="date" className="input !w-40" /><Submit className="btn-ghost">+</Submit></form>
          </Card>
          <Card title={`Séances (${c.sessions.length})`}>
            <form action={addSession} className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-5">
              <input type="hidden" name="clientId" value={c.id} />
              <input name="title" placeholder="Titre de la séance" className="input md:col-span-2" />
              <input name="date" type="datetime-local" className="input" />
              <input name="durationMin" type="number" defaultValue={60} className="input" />
              <Submit className="btn-ghost">+ Séance</Submit>
              <textarea name="notes" placeholder="Compte-rendu (visible par le client)" rows={2} className="input col-span-2 md:col-span-4" />
              <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="visible" defaultChecked /> visible client</label>
            </form>
            {c.sessions.length ? <ul className="divide-y divide-zinc-100">{c.sessions.map((s) => (
              <li key={s.id} className="py-2 text-sm"><div className="flex justify-between"><span><b>{s.title}</b> · {dateTimeFr(s.date)} · {s.durationMin} min {s.user && `· ${s.user.name}`}</span><form action={deleteSession.bind(null, s.id)}><button className="text-xs text-zinc-300 hover:text-red-500">✕</button></form></div>{s.notes && <p className="mt-1 whitespace-pre-line text-zinc-600">{s.notes}</p>}</li>
            ))}</ul> : <Empty>Aucune séance</Empty>}
          </Card>
          <Card title="Tâches delivery">
            <form action={saveTask} className="mb-3 flex gap-2"><input type="hidden" name="clientId" value={c.id} /><input name="title" placeholder="Tâche" required className="input" /><select name="assigneeId" className="input !w-40">{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select><input name="dueDate" type="date" className="input !w-40" /><Submit className="btn-ghost">+</Submit></form>
            {c.tasks.length ? <ul className="space-y-1">{c.tasks.map((t) => (
              <li key={t.id} className="flex items-center gap-2 text-sm"><form action={setTaskStatus.bind(null, t.id, t.status === "DONE" ? "TODO" : "DONE")}><button>{t.status === "DONE" ? "☑" : "☐"}</button></form><span className={t.status === "DONE" ? "text-zinc-400 line-through" : ""}>{t.title}</span><span className="text-xs text-zinc-400">{t.assignee?.name} {t.dueDate && `· ${dateFr(t.dueDate)}`}</span><form action={deleteTask.bind(null, t.id)} className="ml-auto"><button className="text-xs text-zinc-300 hover:text-red-500">✕</button></form></li>
            ))}</ul> : <Empty>—</Empty>}
          </Card>
          <Card title="Demandes du client">
            {c.requests.length ? c.requests.map((r) => (
              <div key={r.id} className="mb-3 rounded-lg border border-zinc-200 p-3 text-sm">
                <div className="flex justify-between"><Badge tone={r.status === "OPEN" ? "amber" : "green"}>{r.status === "OPEN" ? "En attente" : "Traitée"}</Badge><span className="text-xs text-zinc-400">{dateTimeFr(r.createdAt)}</span></div>
                <p className="mt-1 whitespace-pre-line">{r.message}</p>
                {r.status === "OPEN" ? <form action={answerRequest} className="mt-2 flex gap-2"><input type="hidden" name="id" value={r.id} /><input name="response" placeholder="Réponse (visible dans le portail)" className="input" /><Submit className="btn-ghost">Traiter</Submit></form> : r.response && <p className="mt-1 text-emerald-700">↳ {r.response}</p>}
              </div>
            )) : <Empty>Aucune demande</Empty>}
          </Card>
        </div>
        <div className="space-y-4">
          <Card title="Portail client"><CopyField value={portal} /><p className="mt-2 text-xs text-zinc-500">Contrat : {c.contractSignedAt ? <Badge tone="green">signé le {dateFr(c.contractSignedAt)} par {c.contractSignerName}</Badge> : <Badge tone="red">non signé</Badge>}</p>
            <p className="mt-1 text-xs text-zinc-500">Email de bienvenue : {c.welcomeSentAt ? dateTimeFr(c.welcomeSentAt) : "non envoyé"}</p>
            <a href={`/contrat/${c.portalToken}`} target="_blank" className="mt-2 block text-xs text-indigo-600 underline">Voir le contrat</a></Card>
          <Card title="Documents partagés">
            <ul className="mb-2 space-y-1 text-sm">{c.documents.map((d) => <li key={d.id} className="flex justify-between"><a href={d.url} target="_blank" className="text-indigo-600 underline">{d.title}</a><form action={deleteDocument.bind(null, d.id)}><button className="text-xs text-zinc-300 hover:text-red-500">✕</button></form></li>)}</ul>
            <form action={addDocument} className="space-y-2"><input type="hidden" name="clientId" value={c.id} /><input name="title" placeholder="Titre" required className="input" /><input name="url" placeholder="Lien (Drive, Notion…)" required className="input" /><Submit className="btn-ghost">+ Document</Submit></form>
          </Card>
          <Card title="Fiche">
            <form action={updateClient} className="space-y-2">
              <input type="hidden" name="id" value={c.id} />
              <input name="name" defaultValue={c.name} className="input" />
              <input name="email" defaultValue={c.email} className="input" />
              <input name="phone" defaultValue={c.phone || ""} placeholder="Téléphone" className="input" />
              <input name="company" defaultValue={c.company || ""} placeholder="Entreprise" className="input" />
              <div className="grid grid-cols-2 gap-2">
                <select name="status" defaultValue={c.status} className="input">{["ONBOARDING", "ACTIVE", "PAUSED", "COMPLETED", "CHURNED"].map((s) => <option key={s}>{s}</option>)}</select>
                <select name="stage" defaultValue={c.stage} className="input">{STAGES.map((s) => <option key={s}>{s}</option>)}</select>
                <select name="offerId" defaultValue={c.offerId || ""} className="input"><option value="">Offre</option>{offers.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
                <select name="ownerId" defaultValue={c.ownerId || ""} className="input"><option value="">Responsable</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
                <input name="startDate" type="date" defaultValue={iso(c.startDate)} className="input" />
                <input name="endDate" type="date" defaultValue={iso(c.endDate)} className="input" />
              </div>
              <div><label className="label">Heures incluses</label><input name="hoursIncluded" type="number" step="0.5" defaultValue={c.hoursIncluded} className="input" /></div>
              <div><label className="label">Objectifs fixés (visibles par le client)</label><textarea name="objectives" defaultValue={c.objectives} rows={4} className="input" /></div>
              <Submit>Enregistrer</Submit>
            </form>
          </Card>
          <Card title="Appels & paiements">
            <ul className="space-y-1 text-sm">
              {c.calls.map((x) => <li key={x.id}><Link href={`/sales/appels/${x.id}`} className="text-indigo-600 underline">📞 {x.title}</Link> <span className="text-xs text-zinc-400">{dateFr(x.startedAt)}</span></li>)}
              {c.payments.map((p) => <li key={p.id}>💶 {eur(p.amount, 2)} <span className="text-xs text-zinc-400">{dateFr(p.paidAt)} · {p.source}</span></li>)}
              {!c.calls.length && !c.payments.length && <Empty>—</Empty>}
            </ul>
            {c.deal && <p className="mt-2 text-xs text-zinc-500">Vente : closer {c.deal.closer?.name || "—"} · setter {c.deal.setter?.name || "—"}</p>}
            {c.lead && <Link href={`/prospection/leads/${c.lead.id}`} className="mt-1 block text-xs text-indigo-600">Historique prospect →</Link>}
          </Card>
          <form action={deleteClient.bind(null, c.id)}><Submit className="btn-danger" confirm="Supprimer définitivement ce client ?">Supprimer le client</Submit></form>
        </div>
      </div>
    </>
  );
}
