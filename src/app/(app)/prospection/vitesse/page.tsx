import Link from "next/link";
import { db } from "@/lib/db";
import { PageHeader, Card, Stat, Grid, RangePicker, Empty, Avatar, Bar } from "@/components/ui";
import { Submit } from "@/components/forms";
import { Since } from "@/components/since";
import { BarC } from "@/components/charts";
import { fmtDuration } from "@/lib/duration";
import { staleLeadsWhere } from "@/lib/alerts";
import { runJob } from "@/app/actions/settings";
import { rangeFrom, LEAD_STATUS_LABEL, PLATFORM_LABEL, fmtPct } from "@/lib/utils";

const H = 36e5;
const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const median = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const dur = (ms: number) => (ms ? fmtDuration(ms) : "—");

export default async function SpeedPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range } = await searchParams;
  const { from, label } = rangeFrom(range || "30");
  const now = new Date().getTime(); // composant serveur : rendu à chaque requête
  const [leads, stale, users] = await Promise.all([
    db.lead.findMany({ where: { createdAt: { gte: from } }, include: { events: { orderBy: { at: "asc" } }, setter: true } }),
    db.lead.findMany({ where: staleLeadsWhere(), include: { setter: true }, orderBy: { createdAt: "asc" }, take: 100 }),
    db.user.findMany({ where: { active: true } }),
  ]);

  // délai de premier contact : leads entrants (le setter ne les a pas contactés lui-même en premier)
  const inbound = leads.filter((l) => l.medium !== "SETTING");
  const firstContact = inbound.filter((l) => l.contactedAt).map((l) => l.contactedAt!.getTime() - l.createdAt.getTime()).filter((x) => x >= 0);
  const reply = leads.filter((l) => l.repliedAt && l.respondedAt && l.respondedAt > l.repliedAt).map((l) => l.respondedAt!.getTime() - l.repliedAt!.getTime());
  const under1h = firstContact.filter((x) => x <= H).length;
  const under24h = firstContact.filter((x) => x <= 24 * H).length;

  // temps passé par étape (historique des changements d'étape)
  type S = { done: number[]; open: number[] };
  const stages = new Map<string, S>();
  for (const l of leads) {
    l.events.forEach((e, i) => {
      const next = l.events[i + 1];
      const s = stages.get(e.to) || { done: [], open: [] };
      if (next) s.done.push(next.at.getTime() - e.at.getTime()); else s.open.push(now - e.at.getTime());
      stages.set(e.to, s);
    });
  }
  const ORDER = ["NEW", "CONTACTED", "FOLLOW_UP", "REPLIED", "CONVERSATION", "BOOKED", "WON", "LOST", "NO_FIT"];
  const stageRows = ORDER.filter((k) => stages.has(k)).map((k) => ({ k, avgDone: avg(stages.get(k)!.done), passages: stages.get(k)!.done.length, open: stages.get(k)!.open.length, avgOpen: avg(stages.get(k)!.open) }));
  const maxStage = Math.max(1, ...stageRows.map((r) => r.avgDone));

  // passages d'une étape à une autre (A → B) et délai depuis l'entrée du prospect jusqu'à chaque étape
  const trans = new Map<string, number[]>();
  const reach = new Map<string, number[]>();
  for (const l of leads) {
    l.events.forEach((e, i) => {
      const next = l.events[i + 1];
      if (next) { const k = `${e.to}>${next.to}`; trans.set(k, [...(trans.get(k) || []), next.at.getTime() - e.at.getTime()]); }
      if (e.from !== null && !l.events.slice(0, i).some((p) => p.to === e.to)) reach.set(e.to, [...(reach.get(e.to) || []), e.at.getTime() - l.createdAt.getTime()]);
    });
  }
  const stLabel = (k: string) => LEAD_STATUS_LABEL[k] || k;
  const transRows = [...trans].map(([k, v]) => { const [a, b] = k.split(">"); return { a, b, n: v.length, avg: avg(v), med: median(v) }; })
    .sort((x, y) => ORDER.indexOf(x.a) - ORDER.indexOf(y.a) || y.n - x.n);
  const reachRows = ORDER.filter((k) => reach.has(k)).map((k) => ({ k, avg: avg(reach.get(k)!), med: median(reach.get(k)!), n: reach.get(k)!.length }));
  const reachChart = reachRows.map((r) => ({ etape: stLabel(r.k), heures: Math.round((r.med / H) * 10) / 10 }));

  const perSetter = users.filter((u) => u.role !== "DELIVERY").map((u) => {
    const mine = inbound.filter((l) => l.setterId === u.id && l.contactedAt).map((l) => l.contactedAt!.getTime() - l.createdAt.getTime()).filter((x) => x >= 0);
    return { u, avg: avg(mine), n: mine.length, late: stale.filter((l) => l.setterId === u.id).length };
  }).filter((r) => r.n || r.late);

  return (
    <>
      <PageHeader title="Vitesse de traitement" subtitle={`Combien de temps tes prospects attendent, et combien de temps ils restent à chaque étape · ${label}`}>
        <RangePicker base="/prospection/vitesse" current={range || "30"} />
        <form action={runJob.bind(null, "alerte-leads-24h")}><Submit className="btn-ghost" pendingText="Envoi…">Envoyer l&apos;alerte maintenant</Submit></form>
      </PageHeader>
      <Grid cols={4}>
        <Stat highlight label="Délai moyen de premier contact" value={dur(avg(firstContact))} hint={`médiane ${dur(median(firstContact))} · leads entrants`} />
        <Stat label="Contactés en moins d'1 h" value={fmtPct(under1h, firstContact.length)} hint={`${under24h} en moins de 24 h sur ${firstContact.length}`} tone={under1h / Math.max(1, firstContact.length) >= 0.5 ? "good" : "warn"} />
        <Stat label="Non contactés depuis plus de 24 h" value={stale.length} tone={stale.length ? "bad" : "good"} hint="un email d'alerte part automatiquement" />
        <Stat label="Délai moyen de réponse" value={dur(avg(reply))} hint="entre la réponse du prospect et la nôtre" />
      </Grid>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card title="Prospects qui attendent un premier contact" className="lg:col-span-3">
          {stale.length ? <div className="overflow-x-auto"><table className="table"><thead><tr><th>Prospect</th><th>Canal</th><th>Setter</th><th>En attente depuis</th><th></th></tr></thead><tbody>
            {stale.map((l) => (
              <tr key={l.id}>
                <td><Link href={`/prospection/leads/${l.id}`} className="cell-person"><Avatar name={l.name} size={30} /><span><b>{l.name}</b><small>{l.email || l.handle || ""}</small></span></Link></td>
                <td>{PLATFORM_LABEL[l.channel]}</td>
                <td>{l.setter?.name || <span className="text-muted">non assigné</span>}</td>
                <td><Since date={l.createdAt} warnAfterH={24} /></td>
                <td><Link href={`/prospection/inbox?lead=${l.id}`} className="btn btn--ink btn-sm">Contacter</Link></td>
              </tr>
            ))}
          </tbody></table></div> : <Empty>Aucun prospect n&apos;attend depuis plus de 24 h. 👏</Empty>}
        </Card>
        <Card title="Temps moyen par étape" className="lg:col-span-2">
          {stageRows.length ? <div className="space-y-3">{stageRows.map((r) => (
            <div key={r.k}>
              <div className="mb-1 flex justify-between gap-2 text-[13px]"><b>{LEAD_STATUS_LABEL[r.k]}</b><span className="text-muted">{dur(r.avgDone)} en moyenne · {r.open} en cours ({dur(r.avgOpen)})</span></div>
              <Bar value={r.avgDone} max={maxStage} tone={r.avgDone > 3 * 24 * H ? "red" : r.avgDone > 24 * H ? "amber" : "green"} />
            </div>
          ))}</div> : <Empty>L&apos;historique se remplit au fil des changements d&apos;étape.</Empty>}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card title="Depuis l'entrée du prospect : combien de temps pour atteindre chaque étape" className="lg:col-span-3" action={<span className="text-[12px] text-muted">médiane, en heures</span>}>
          {reachChart.length ? <BarC data={reachChart} x="etape" series={[{ key: "heures", label: "Heures (médiane)" }]} height={260} /> : <Empty>Le graphique se remplit au fil des changements d&apos;étape.</Empty>}
          {reachRows.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{reachRows.map((r) => <span key={r.k} className="spill"><i style={{ background: "var(--pine)" }} />{stLabel(r.k)} : {dur(r.med)} <span className="text-muted">({r.n})</span></span>)}</div>}
        </Card>
        <Card title="D'une étape à l'autre" className="lg:col-span-2">
          {transRows.length ? <div className="max-h-[340px] overflow-y-auto"><table className="table"><thead><tr><th>Passage</th><th>Médiane</th><th>Moyenne</th><th>Nb</th></tr></thead><tbody>
            {transRows.map((t) => <tr key={t.a + t.b}><td className="font-medium">{stLabel(t.a)} → {stLabel(t.b)}</td><td className="font-semibold">{dur(t.med)}</td><td>{dur(t.avg)}</td><td>{t.n}</td></tr>)}
          </tbody></table></div> : <Empty>Aucun passage enregistré sur la période.</Empty>}
        </Card>
      </div>

      <Card title="Par membre de l'équipe" className="mt-4">
        {perSetter.length ? <table className="table"><thead><tr><th>Membre</th><th>Délai moyen de 1er contact</th><th>Leads traités</th><th>En retard (&gt; 24 h)</th></tr></thead><tbody>
          {perSetter.map((r) => <tr key={r.u.id}><td className="font-semibold">{r.u.name}</td><td>{dur(r.avg)}</td><td>{r.n}</td><td className={r.late ? "font-bold text-red-600" : ""}>{r.late}</td></tr>)}
        </tbody></table> : <Empty>Pas encore de données sur la période.</Empty>}
      </Card>
    </>
  );
}
