import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { clientHealth } from "@/lib/business";
import { Bar, Empty } from "@/components/ui";
import { dateFr, dateTimeFr } from "@/lib/utils";
import { RequestForm } from "./request";

export default async function Portal({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const c = await db.client.findUnique({
    where: { portalToken: token },
    include: { offer: true, owner: true, sessions: { where: { visibleToClient: true }, orderBy: { date: "desc" } }, milestones: { orderBy: { order: "asc" } }, requests: { orderBy: { createdAt: "desc" } }, documents: true, calls: true },
  });
  if (!c) notFound();
  const allSessions = await db.coachingSession.findMany({ where: { clientId: c.id } });
  const h = clientHealth({ ...c, sessions: allSessions });
  const company = (await db.setting.findUnique({ where: { key: "COMPANY_NAME" } }))?.value;
  return (
    <div className="min-h-screen">
      <header className="border-b border-white/[0.08] bg-[rgb(14_3_48/0.6)] px-4 py-6 text-white backdrop-blur-xl"><div className="mx-auto max-w-4xl"><div className="text-sm text-zinc-400">{company}, ton espace client</div><h1 className="mt-1 font-display text-2xl font-medium">Bonjour {c.name.split(" ")[0]} 👋</h1><p className="text-sm text-zinc-400">{c.offer?.name} · du {dateFr(c.startDate)} au {dateFr(c.endDate)}</p></div></header>
      <main className="mx-auto max-w-4xl space-y-4 p-4">
        {!c.contractSignedAt && <Link href={`/contrat/${token}`} className="block rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">✍️ <b>Onboarding :</b> signe ton contrat pour démarrer → cliquer ici</Link>}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="card"><div className="text-xs text-zinc-500">Avancement</div><div className="mt-1 text-3xl font-semibold">{Math.round(h.progress * 100)} %</div><div className="mt-2"><Bar value={h.progress} max={1} tone="green" /></div></div>
          <div className="card"><div className="text-xs text-zinc-500">Heures de suivi restantes</div><div className="mt-1 text-3xl font-semibold">{h.hoursLeft.toFixed(1)} h</div><div className="text-xs text-zinc-400">sur {c.hoursIncluded} h</div></div>
          <div className="card"><div className="text-xs text-zinc-500">Ton responsable</div><div className="mt-1 text-lg font-semibold">{c.owner?.name || "—"}</div><div className="text-xs text-zinc-400">{c.owner?.email}</div></div>
        </div>
        {c.objectives && <div className="card"><h2 className="mb-2 font-semibold">🎯 Tes objectifs</h2><p className="whitespace-pre-line text-sm text-zinc-700">{c.objectives}</p></div>}
        <div className="card"><h2 className="mb-3 font-semibold">🗺 Ton parcours</h2>
          <ol className="space-y-2">{c.milestones.map((m, i) => <li key={m.id} className="flex items-center gap-3 text-sm"><span className={m.done ? "flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-xs text-white" : "flex h-6 w-6 items-center justify-center rounded-full border border-zinc-300 text-xs text-zinc-400"}>{m.done ? "✓" : i + 1}</span><span className={m.done ? "text-zinc-500" : "font-medium"}>{m.title}</span></li>)}</ol>
        </div>
        <div className="card"><h2 className="mb-3 font-semibold">📒 Ce qu&apos;on a fait ensemble</h2>
          {c.sessions.length ? <ul className="divide-y divide-zinc-100">{c.sessions.map((s) => <li key={s.id} className="py-3 text-sm"><div className="font-medium">{s.title} <span className="font-normal text-zinc-400">· {dateTimeFr(s.date)} · {s.durationMin} min</span></div>{s.notes && <p className="mt-1 whitespace-pre-line text-zinc-600">{s.notes}</p>}</li>)}</ul> : <Empty>Les comptes-rendus de séance apparaîtront ici.</Empty>}
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="card"><h2 className="mb-3 font-semibold">📁 Documents partagés</h2>{c.documents.length ? <ul className="space-y-1 text-sm">{c.documents.map((d) => <li key={d.id}><a href={d.url} target="_blank" className="text-indigo-600 underline">{d.title}</a></li>)}</ul> : <Empty>Aucun document</Empty>}<Link href={`/contrat/${token}`} className="mt-2 block text-xs text-zinc-500 underline">Mon contrat</Link></div>
          <div className="card"><h2 className="mb-3 font-semibold">💬 Une demande ?</h2><RequestForm token={token} />
            {c.requests.length > 0 && <ul className="mt-3 space-y-2 border-t border-zinc-100 pt-3 text-sm">{c.requests.map((r) => <li key={r.id}><div className="text-zinc-700">{r.message}</div>{r.response ? <div className="text-emerald-700">↳ {r.response}</div> : <div className="text-xs text-amber-600">en cours de traitement</div>}</li>)}</ul>}
          </div>
        </div>
      </main>
    </div>
  );
}
