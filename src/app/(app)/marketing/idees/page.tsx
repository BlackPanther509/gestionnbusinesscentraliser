import Link from "next/link";
import { db } from "@/lib/db";
import { PageHeader, Card, Badge, Empty, Notice } from "@/components/ui";
import { Submit } from "@/components/forms";
import { saveIdea, deleteIdea, publishIdeaNow, generateIdeasAction, setIdeaStatus, loadShootingPlan, deleteGenericIdeas } from "@/app/actions/marketing";
import { DragBoard } from "@/components/board";
import { cn, dateTimeFr, PLATFORM_LABEL } from "@/lib/utils";
import { KINDS, dayOf, hookOf, kindOf, numOf } from "@/lib/content-plan";
import type { ContentIdea } from "@prisma/client";

const COLS = [
  { s: "IDEA", l: "💡 Idées" }, { s: "DRAFT", l: "✍️ Brouillons" }, { s: "SCHEDULED", l: "🗓 Programmé" }, { s: "PUBLISHED", l: "✅ Publié" }, { s: "FAILED", l: "⚠️ Échec" },
] as const;
const KIND_LABEL: Record<string, string> = { ATTENTION: "Attention", EXPERTISE: "Expertise", PREUVE: "Preuve", CONNEXION: "Connexion", CONVERSION: "Conversion" };
const PL = ["INSTAGRAM", "YOUTUBE", "TIKTOK"];

function IdeaForm({ idea }: { idea?: ContentIdea }) {
  const local = (d?: Date | null) => (d ? new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : "");
  return (
    <form action={saveIdea} className="space-y-3">
      {idea && <input type="hidden" name="id" value={idea.id} />}
      <div><label className="label">Titre / hook</label><input name="title" defaultValue={idea?.title} required className="input" /></div>
      <div><label className="label">Fiche de tournage, ou texte du post (publié tel quel si tu le programmes)</label><textarea name="body" defaultValue={idea?.body} rows={14} className="input" /></div>
      <div className="flex flex-wrap gap-3 text-sm">{PL.map((p) => <label key={p} className="flex items-center gap-1.5"><input type="checkbox" name="platforms" value={p} defaultChecked={idea?.platforms.includes(p as never)} /> {PLATFORM_LABEL[p]}</label>)}</div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div><label className="label">Média (URL publique image/vidéo, requis pour Instagram)</label><input name="mediaUrl" defaultValue={idea?.mediaUrl || ""} className="input" /></div>
        <div><label className="label">Publication programmée</label><input name="scheduledAt" type="datetime-local" defaultValue={local(idea?.scheduledAt)} className="input" /></div>
        <div><label className="label">Statut</label><select name="status" defaultValue={idea?.status || "IDEA"} className="input">{COLS.map((c) => <option key={c.s} value={c.s}>{c.l}</option>)}</select></div>
      </div>
      <div className="flex gap-2"><Submit>{idea ? "Enregistrer" : "Ajouter l'idée"}</Submit>{idea && <Link href="/marketing/idees" className="btn-ghost">Annuler</Link>}</div>
    </form>
  );
}

export default async function IdeasPage({ searchParams }: { searchParams: Promise<{ edit?: string; error?: string; type?: string }> }) {
  const sp = await searchParams;
  const ideas = (await db.contentIdea.findMany({ orderBy: [{ scheduledAt: "asc" }, { createdAt: "desc" }] })).sort((a, b) => (numOf(a.title) || 1e9) - (numOf(b.title) || 1e9));
  const type = KINDS.find((k) => k === sp.type);
  const count = (k?: string) => ideas.filter((i) => i.status === "IDEA" && (!k || kindOf(i.title) === k)).length;
  const editing = sp.edit ? ideas.find((i) => i.id === sp.edit) : undefined;
  return (
    <>
      <PageHeader title="Idées & publication" subtitle="Tes contenus sont numérotés : tourne-les et sors-les dans l'ordre. Glisse une fiche dans « Publié » quand la vidéo est sortie.">
        <div className="flex flex-wrap gap-2">
          <form action={loadShootingPlan}><Submit pendingText="Chargement…">Charger mon plan de tournage</Submit></form>
          <form action={generateIdeasAction}><Submit className="btn-ghost" pendingText="Claude réfléchit…">Proposer la journée suivante (7 contenus)</Submit></form>
          <form action={deleteGenericIdeas}><Submit className="btn-danger" pendingText="Suppression…" confirm="Supprimer toutes les idées génériques (IA, veille, assistant) non programmées ? Tes idées manuelles et ton plan de tournage sont conservés.">Vider les idées génériques</Submit></form>
        </div>
      </PageHeader>
      {sp.error && <Notice tone="red">{sp.error}</Notice>}
      {editing ? <Card title="Modifier" className="mb-4"><IdeaForm key={editing.id} idea={editing} /></Card>
        : <details className="mb-4"><summary className="btn-ghost inline-flex cursor-pointer">Ajouter une idée</summary><Card className="mt-3"><IdeaForm key="new" /></Card></details>}
      <div className="seg mb-4 flex-wrap" role="group" aria-label="Type de contenu">
        {[undefined, ...KINDS].map((k) => <Link key={k || "tous"} href={k ? `?type=${k}` : "?"} scroll={false} className={cn("seg__btn", type === k && "is-on")} aria-current={type === k ? "true" : undefined}>{k ? KIND_LABEL[k] : "Tous"} {count(k)}</Link>)}
      </div>
      <DragBoard move={setIdeaStatus} className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))]">
        {COLS.map((c) => {
          const list = ideas.filter((i) => i.status === c.s && (!type || kindOf(i.title) === type));
          return (
            <div key={c.s} data-drop={c.s} className="rounded-xl bg-zinc-100/70 p-3">
              <div className="mb-2 text-sm font-semibold">{c.l} <span className="text-zinc-400">{list.length}</span></div>
              <div data-drop-list="" className="min-h-16 space-y-2">
                {list.length ? list.map((i) => (
                  <div key={i.id} data-drag={i.id} className="rounded-lg border border-zinc-200 bg-white p-3 text-sm shadow-sm">
                    {numOf(i.title) > 0 && <p className="mb-1 text-xs text-zinc-500">#{String(numOf(i.title)).padStart(3, "0")}{dayOf(i.body) > 0 && ` · Jour ${dayOf(i.body)}`} · {KIND_LABEL[kindOf(i.title)] || kindOf(i.title)}</p>}
                    <Link href={`/marketing/idees?edit=${i.id}`} className="font-medium hover:underline">{numOf(i.title) ? hookOf(i.title) : i.title}</Link>
                    {/\nSCRIPT\n/.test(i.body) ? (
                      <details data-no-drag="" className="mt-2 text-sm">
                        <summary className="cursor-pointer py-1 text-xs font-medium">Voir le script{/\[[^\]]+\]/.test(i.body.split("\nSCRIPT\n")[1].split("\nDÉCLINAISONS")[0]) && " · infos à compléter"}</summary>
                        <p className="mt-1 whitespace-pre-line leading-relaxed">{i.body}</p>
                      </details>
                    ) : <p className="mt-1 line-clamp-3 text-xs text-zinc-500 whitespace-pre-line">{i.body}</p>}
                    <div className="mt-2 flex flex-wrap gap-1">{i.platforms.map((p) => <Badge key={p} tone="indigo">{PLATFORM_LABEL[p]}</Badge>)}{i.source && i.source !== "manuel" && <Badge tone="purple">{i.source}</Badge>}</div>
                    {i.scheduledAt && i.status === "SCHEDULED" && <div className="mt-1 text-xs text-zinc-500">🗓 {dateTimeFr(i.scheduledAt)}</div>}
                    {i.error && <div className="mt-1 text-xs text-red-600">{i.error}</div>}
                    {i.publishedUrls && Object.entries(i.publishedUrls as Record<string, string>).map(([k, u]) => <a key={k} href={u} target="_blank" className="mt-1 block text-xs text-indigo-600 underline">{PLATFORM_LABEL[k]} ↗</a>)}
                    <div className="mt-2 flex gap-1">
                      {i.status !== "PUBLISHED" && i.platforms.length > 0 && <form action={publishIdeaNow.bind(null, i.id)}><Submit className="btn-ghost btn-sm" pendingText="Publication…" confirm="Publier maintenant ?">Publier</Submit></form>}
                      <form action={deleteIdea.bind(null, i.id)}><Submit className="btn-danger" confirm="Supprimer ?">Suppr.</Submit></form>
                    </div>
                  </div>
                )) : <Empty>—</Empty>}
              </div>
            </div>
          );
        })}
      </DragBoard>
    </>
  );
}
