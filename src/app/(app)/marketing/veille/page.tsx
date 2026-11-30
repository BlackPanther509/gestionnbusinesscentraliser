import { db } from "@/lib/db";
import { PageHeader, Card, Badge, Empty, Notice } from "@/components/ui";
import { Submit } from "@/components/forms";
import { saveCompetitor, deleteCompetitor, runWatchNow, deleteInsight, ideaFromInsight } from "@/app/actions/marketing";
import { dateFr, dateTimeFr } from "@/lib/utils";

export default async function WatchPage({ searchParams }: { searchParams: Promise<{ error?: string; c?: string }> }) {
  const sp = await searchParams;
  const [comps, insights] = await Promise.all([
    db.competitor.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { insights: true } } } }),
    db.competitorInsight.findMany({ where: sp.c ? { competitorId: sp.c } : {}, include: { competitor: true }, orderBy: [{ createdAt: "desc" }, { score: "desc" }], take: 100 }),
  ]);
  return (
    <>
      <PageHeader title="Veille concurrentielle" subtitle="Un agent IA (Claude + recherche web) analyse chaque matin ce que publient et lancent tes concurrents.">
        <form action={runWatchNow}><Submit pendingText="Analyse en cours (1-3 min)…">🔎 Lancer la veille maintenant</Submit></form>
      </PageHeader>
      {sp.error && <Notice tone="red">{sp.error}</Notice>}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4">
          <Card title="Ajouter un concurrent">
            <form action={saveCompetitor} className="space-y-2">
              <input name="name" placeholder="Nom *" required className="input" />
              <input name="website" placeholder="Site web" className="input" />
              <input name="instagram" placeholder="Instagram (@…)" className="input" />
              <input name="linkedin" placeholder="LinkedIn (URL)" className="input" />
              <input name="youtube" placeholder="YouTube (URL / @)" className="input" />
              <input name="tiktok" placeholder="TikTok (@…)" className="input" />
              <textarea name="notes" placeholder="Notes (positionnement, offre…)" rows={2} className="input" />
              <Submit>Ajouter</Submit>
            </form>
          </Card>
          <Card title={`Concurrents suivis (${comps.length})`}>
            {comps.length ? <ul className="space-y-3 text-sm">{comps.map((c) => (
              <li key={c.id} className="border-b border-zinc-100 pb-3 last:border-0">
                <div className="flex items-center justify-between"><a href={`?c=${c.id}`} className="font-medium hover:underline">{c.name}</a><form action={deleteCompetitor.bind(null, c.id)}><Submit className="btn-danger" confirm="Supprimer ?">✕</Submit></form></div>
                <div className="text-xs text-zinc-400">{c._count.insights} éléments · vérifié {c.lastCheckedAt ? dateFr(c.lastCheckedAt) : "jamais"}</div>
                {c.lastReport && <p className="mt-1 whitespace-pre-line text-xs text-zinc-600">{c.lastReport}</p>}
              </li>
            ))}</ul> : <Empty>Ajoute tes concurrents</Empty>}
          </Card>
        </div>
        <Card title={`Fil de veille${sp.c ? " (filtré)" : ""}`} className="lg:col-span-2" action={sp.c ? <a href="?" className="text-xs text-indigo-600">Tout voir</a> : null}>
          {insights.length ? <div className="space-y-3">{insights.map((i) => (
            <div key={i.id} className="rounded-lg border border-zinc-200 p-3">
              <div className="flex flex-wrap items-center gap-2 text-xs"><Badge tone="indigo">{i.competitor?.name}</Badge><Badge>{i.kind}</Badge>{i.platform && <Badge>{i.platform}</Badge>}<Badge tone={i.score >= 7 ? "green" : "gray"}>potentiel {i.score}/10</Badge><span className="text-zinc-400">{dateTimeFr(i.createdAt)}</span></div>
              <div className="mt-1.5 font-medium">{i.url ? <a href={i.url} target="_blank" className="hover:underline">{i.title} ↗</a> : i.title}</div>
              <p className="mt-1 text-sm text-zinc-600">{i.summary}</p>
              {i.angle && <p className="mt-1 text-sm text-emerald-700">💡 Angle pour toi : {i.angle}</p>}
              <div className="mt-2 flex gap-1"><form action={ideaFromInsight.bind(null, i.id)}><Submit className="btn-ghost btn-sm">→ Créer une idée</Submit></form><form action={deleteInsight.bind(null, i.id)}><Submit className="btn-danger">Ignorer</Submit></form></div>
            </div>
          ))}</div> : <Empty>Aucun élément. Ajoute des concurrents et lance la veille (nécessite la clé Claude).</Empty>}
        </Card>
      </div>
    </>
  );
}
