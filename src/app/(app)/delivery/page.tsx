import { DragBoard } from "@/components/board";
import { setStage } from "@/app/actions/delivery";
import Link from "next/link";
import { db } from "@/lib/db";
import { PageHeader, Card, Stat, Grid, Health, Badge, Bar } from "@/components/ui";
import { Submit, AutoForm } from "@/components/forms";
import { createClient } from "@/app/actions/delivery";
import { setStageForm } from "./stage";
import { clientHealth } from "@/lib/business";
import { dateFr, eur, STAGES } from "@/lib/utils";



export default async function DeliveryPage() {
  const [clients, users, offers] = await Promise.all([
    db.client.findMany({ where: { status: { not: "CHURNED" } }, include: { offer: true, owner: true, sessions: true, milestones: true, requests: true, calls: true, payments: true }, orderBy: { startDate: "desc" } }),
    db.user.findMany({ where: { active: true } }), db.offer.findMany({ where: { active: true } }),
  ]);
  const rows = clients.map((c) => ({ c, h: clientHealth(c) }));
  const active = rows.filter((r) => ["ONBOARDING", "ACTIVE"].includes(r.c.status));
  const in30 = new Date();
  in30.setDate(in30.getDate() + 30);
  const renewals = active.filter((r) => r.c.endDate && r.c.endDate <= in30);
  return (
    <>
      <PageHeader title="Projets clients" subtitle="Suivi delivery : avancement, heures, santé, renouvellements" />
      <Grid cols={5}>
        <Stat label="Clients actifs" value={active.length} />
        <Stat label="Santé moyenne" value={`${active.length ? Math.round(active.reduce((s, r) => s + r.h.score, 0) / active.length) : 0}/100`} />
        <Stat label="Clients à risque" value={active.filter((r) => r.h.level === "bad").length} tone={active.some((r) => r.h.level === "bad") ? "bad" : "good"} />
        <Stat label="Renouvellements à ouvrir (30 j)" value={renewals.length} tone={renewals.length ? "warn" : undefined} />
        <Stat label="Demandes en attente" value={active.reduce((s, r) => s + r.c.requests.filter((x) => x.status === "OPEN").length, 0)} />
      </Grid>
      {renewals.length > 0 && (
        <Card title="🔁 Renouvellements à ouvrir" className="mt-4">
          <div className="flex flex-wrap gap-2">{renewals.map((r) => <Link key={r.c.id} href={`/delivery/${r.c.id}`} className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm"><b>{r.c.name}</b> — fin le {dateFr(r.c.endDate)} · santé {r.h.score}</Link>)}</div>
        </Card>
      )}
      <DragBoard move={setStage}>
      <div className="mt-4 flex gap-3 overflow-x-auto pb-4" data-board-scroll="">
        {STAGES.map((st) => {
          const list = rows.filter((r) => (r.c.stage || "Onboarding") === st);
          return (
            <div key={st} data-drop={st} className="w-72 shrink-0 rounded-xl bg-zinc-100/70 p-2.5">
              <div className="mb-2 px-1 text-sm font-semibold">{st} <span className="text-zinc-400">{list.length}</span></div>
              <div data-drop-list="" className="min-h-16 space-y-2">
                {list.map(({ c, h }) => (
                  <div key={c.id} data-drag={c.id} className="rounded-lg border border-zinc-200 bg-white p-3 text-sm shadow-sm">
                    <div className="flex items-start justify-between gap-1"><Link href={`/delivery/${c.id}`} className="font-medium hover:underline">{c.name}</Link><Health score={h.score} /></div>
                    <div className="text-xs text-zinc-500">{c.offer?.name || "—"} · {c.owner?.name || "sans responsable"}</div>
                    <div className="mt-2"><div className="mb-0.5 flex justify-between text-[11px] text-zinc-500"><span>Avancement {Math.round(h.progress * 100)} %</span><span>temps {Math.round(h.timeRatio * 100)} %</span></div><Bar value={h.progress} max={1} tone={h.level === "good" ? "green" : h.level === "warn" ? "amber" : "red"} /></div>
                    <div className="mt-1.5 flex flex-wrap gap-1 text-[11px]"><Badge>{h.hoursLeft.toFixed(1)} h restantes</Badge>{c.requests.some((r) => r.status === "OPEN") && <Badge tone="amber">demande</Badge>}{!c.contractSignedAt && <Badge tone="red">contrat non signé</Badge>}<Badge tone="green">{eur(c.payments.filter((p) => p.status === "succeeded").reduce((s, p) => s + p.amount, 0))}</Badge></div>
                    <AutoForm action={setStageForm} className="mt-2"><input type="hidden" name="id" value={c.id} /><select name="stage" defaultValue={c.stage} className="input !py-1 !text-xs">{STAGES.map((s) => <option key={s}>{s}</option>)}</select></AutoForm>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      </DragBoard>
      <Card title="Ajouter un client manuellement (hors vente validée)">
        <form action={createClient} className="grid grid-cols-2 gap-2 md:grid-cols-6">
          <input name="name" placeholder="Nom *" required className="input" />
          <input name="email" type="email" placeholder="Email *" required className="input" />
          <input name="company" placeholder="Entreprise" className="input" />
          <select name="offerId" className="input"><option value="">Offre</option>{offers.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
          <select name="ownerId" className="input"><option value="">Responsable</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
          <Submit>Créer</Submit>
        </form>
      </Card>
    </>
  );
}
