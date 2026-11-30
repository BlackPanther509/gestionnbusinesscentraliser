import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { PageHeader, Card, Badge, Empty, Notice, Markdown } from "@/components/ui";
import { Submit } from "@/components/forms";
import { analyzeCallAction } from "@/app/actions/sales";
import { dateTimeFr } from "@/lib/utils";

export default async function CallPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const call = await db.call.findUnique({ where: { id }, include: { lead: true, client: true, appointment: true } });
  if (!call) notFound();
  return (
    <>
      <PageHeader title={call.title} subtitle={`${dateTimeFr(call.startedAt)} · ${Math.round(call.durationMin)} min`}>
        <Link href="/sales/appels" className="btn-ghost">← Appels</Link>
        {call.recordingUrl && <a href={call.recordingUrl} target="_blank" className="btn-ghost">▶ Enregistrement</a>}
        <form action={analyzeCallAction.bind(null, call.id)}><Submit pendingText="Analyse…">{call.aiAnalysis ? "Ré-analyser" : "🧠 Analyser avec l'IA"}</Submit></form>
      </PageHeader>
      {sp.error && <Notice tone="red">{sp.error}</Notice>}
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        {call.lead && <Link href={`/prospection/leads/${call.lead.id}`}><Badge tone="indigo">Prospect : {call.lead.name}</Badge></Link>}
        {call.client && <Link href={`/delivery/${call.client.id}`}><Badge tone="green">Client : {call.client.name}</Badge></Link>}
        {call.appointment && <Badge>RDV du {dateTimeFr(call.appointment.startAt)}</Badge>}
        {call.aiScore != null && <Badge tone={call.aiScore >= 7 ? "green" : "amber"}>Score {call.aiScore}/10</Badge>}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Analyse IA">{call.aiAnalysis ? <Markdown text={call.aiAnalysis} /> : <Empty>Pas encore analysé</Empty>}</Card>
        <div className="space-y-4">
          {call.summary && <Card title="Résumé (Fathom)"><Markdown text={call.summary} /></Card>}
          <Card title="Transcript">{call.transcript ? <pre className="max-h-[60vh] overflow-y-auto whitespace-pre-wrap text-xs text-zinc-600">{call.transcript}</pre> : <Empty>—</Empty>}</Card>
        </div>
      </div>
    </>
  );
}
