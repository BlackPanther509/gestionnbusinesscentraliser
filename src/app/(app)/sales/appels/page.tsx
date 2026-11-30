import Link from "next/link";
import { db } from "@/lib/db";
import { PageHeader, Card, Badge, Empty, Notice } from "@/components/ui";
import { Submit } from "@/components/forms";
import { syncCallsAction, addCallManual } from "@/app/actions/sales";
import { getConfig } from "@/lib/config";
import { dateTimeFr } from "@/lib/utils";

export default async function CallsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const [calls, fathom] = await Promise.all([
    db.call.findMany({ include: { lead: true, client: true }, orderBy: { startedAt: "desc" }, take: 200 }),
    getConfig("FATHOM_API_KEY"),
  ]);
  return (
    <>
      <PageHeader title="Appels & analyses IA" subtitle="Chaque appel Fathom est rattaché au prospect/client puis analysé par Claude (points forts, erreurs, objections, prochaines étapes).">
        {fathom && <form action={syncCallsAction}><Submit className="btn-ghost" pendingText="Synchro…">↻ Synchroniser Fathom</Submit></form>}
      </PageHeader>
      {sp.error && <Notice tone="red">{sp.error}</Notice>}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Appels" className="lg:col-span-2">
          {calls.length ? <table className="table"><thead><tr><th>Date</th><th>Appel</th><th>Avec</th><th>Durée</th><th>Score IA</th></tr></thead><tbody>
            {calls.map((c) => (
              <tr key={c.id}><td className="whitespace-nowrap">{dateTimeFr(c.startedAt)}</td><td><Link href={`/sales/appels/${c.id}`} className="font-medium hover:underline">{c.title}</Link></td>
                <td className="text-xs">{c.client ? <Badge tone="green">client · {c.client.name}</Badge> : c.lead ? <Badge tone="indigo">prospect · {c.lead.name}</Badge> : <span className="text-zinc-400">non rattaché</span>}</td>
                <td>{Math.round(c.durationMin)} min</td><td>{c.aiScore != null ? <Badge tone={c.aiScore >= 7 ? "green" : c.aiScore >= 5 ? "amber" : "red"}>{c.aiScore}/10</Badge> : c.aiAnalysis ? "✓" : "—"}</td></tr>
            ))}
          </tbody></table> : <Empty>Aucun appel. Connecte Fathom (webhook) ou ajoute un transcript manuellement.</Empty>}
        </Card>
        <Card title="Ajouter un appel (transcript collé)">
          <form action={addCallManual} className="space-y-2">
            <input name="title" placeholder="Titre" className="input" />
            <input name="startedAt" type="datetime-local" className="input" />
            <input name="durationMin" type="number" placeholder="Durée (min)" className="input" />
            <input name="recordingUrl" placeholder="Lien d'enregistrement" className="input" />
            <textarea name="transcript" rows={8} placeholder="Colle le transcript (Fathom, Zoom, Meet, tl;dv…)" className="input" />
            <Submit>Ajouter</Submit>
          </form>
        </Card>
      </div>
    </>
  );
}
