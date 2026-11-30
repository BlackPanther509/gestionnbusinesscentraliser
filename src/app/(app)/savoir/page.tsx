/* eslint-disable @next/next/no-img-element -- vignettes externes (YouTube, Loom) */
import Link from "next/link";
import { db } from "@/lib/db";
import { PageHeader, Card, Empty, Markdown, Badge, Notice } from "@/components/ui";
import { Submit } from "@/components/forms";
import { saveDoc, deleteDoc } from "@/app/actions/savoir";
import { toEmbed, type Embed } from "@/lib/embed";
import { dateFr, cn } from "@/lib/utils";
import { PlayCircle, FileText, BookOpen } from "lucide-react";

const DEFAULT_FOLDERS = ["Offres", "Closing", "Setting", "Prospection", "Contenu", "Delivery", "Process", "Entreprise"];
const KIND_LABEL: Record<string, string> = { doc: "Document", video: "Vidéo", file: "Fichier" };

function Player({ e, title }: { e: Embed; title: string }) {
  if (e.kind === "video") return <video src={e.src} controls playsInline className="aspect-video w-full rounded-[18px] bg-black" />;
  if (e.kind === "link") return <a href={e.src} target="_blank" rel="noreferrer" className="btn-ghost">Ouvrir {e.provider} ↗</a>;
  return (
    <div className={cn("overflow-hidden rounded-[18px] border border-zinc-200 bg-black/5", e.ratio === "video" ? "aspect-video" : "h-[78vh]")}>
      <iframe src={e.src} title={title} className="h-full w-full" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
    </div>
  );
}

export default async function KnowledgePage({ searchParams }: { searchParams: Promise<{ folder?: string; doc?: string; edit?: string; new?: string; q?: string; error?: string; vue?: string }> }) {
  const sp = await searchParams;
  const docs = await db.knowledgeDoc.findMany({ orderBy: [{ folder: "asc" }, { position: "asc" }, { title: "asc" }], select: { id: true, folder: true, title: true, updatedAt: true, tags: true, kind: true, mediaUrl: true } });
  const folders = [...new Set([...DEFAULT_FOLDERS, ...docs.map((d) => d.folder)])];
  const q = sp.q?.toLowerCase();
  const matching = q ? (await db.knowledgeDoc.findMany({ where: { OR: [{ title: { contains: q, mode: "insensitive" } }, { content: { contains: q, mode: "insensitive" } }] }, select: { id: true } })).map((d) => d.id) : null;
  const visible = docs.filter((d) => (!sp.folder || d.folder === sp.folder) && (!matching || matching.includes(d.id)) && (!sp.vue || (sp.vue === "videos" ? d.kind === "video" : d.kind !== "video")));
  const doc = sp.doc ? await db.knowledgeDoc.findUnique({ where: { id: sp.doc } }) : null;
  const editing = sp.edit === "1" || sp.new === "1";
  const embed = doc ? toEmbed(doc.mediaUrl) : null;
  const qs = (o: Record<string, string | undefined>) => "?" + new URLSearchParams(Object.entries({ folder: sp.folder, vue: sp.vue, ...o }).filter(([, v]) => v) as [string, string][]).toString();
  const videos = docs.filter((d) => d.kind === "video").length;

  return (
    <>
      <PageHeader title="Formation & savoir" subtitle="Vidéos de formation, scripts, offres et process, lisibles directement ici. L'équipe s'y forme, et Jarvis s'en sert comme contexte.">
        <Link href={`/savoir?new=1&vue=videos${sp.folder ? `&folder=${encodeURIComponent(sp.folder)}` : ""}`} className="btn-ghost">+ Vidéo</Link>
        <Link href={`/savoir?new=1${sp.folder ? `&folder=${encodeURIComponent(sp.folder)}` : ""}`} className="btn">+ Document</Link>
      </PageHeader>
      {sp.error && <Notice tone="red">{sp.error}</Notice>}
      <div className="seg mb-4">
        <Link href={qs({ vue: undefined })} className={cn("seg__btn", !sp.vue && "is-on")}>Tout ({docs.length})</Link>
        <Link href={qs({ vue: "videos" })} className={cn("seg__btn", sp.vue === "videos" && "is-on")}>Vidéos ({videos})</Link>
        <Link href={qs({ vue: "docs" })} className={cn("seg__btn", sp.vue === "docs" && "is-on")}>Documents ({docs.length - videos})</Link>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[220px_1fr]">
        <Card className="!p-3 lg:sticky lg:top-4 lg:self-start">
          <form className="mb-2"><input name="q" defaultValue={sp.q} placeholder="Rechercher…" className="input" /></form>
          <Link href={qs({ folder: undefined, doc: undefined })} className={cn("flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm", !sp.folder && "bg-zinc-100 font-semibold")}><BookOpen size={15} /> Tous les modules</Link>
          {folders.map((f) => <Link key={f} href={qs({ folder: f, doc: undefined })} className={cn("flex justify-between rounded-xl px-2 py-1.5 text-sm", sp.folder === f && "bg-zinc-100 font-semibold")}><span>{f}</span><span className="text-muted">{docs.filter((d) => d.folder === f).length}</span></Link>)}
        </Card>

        <div className="min-w-0 space-y-4">
          {(editing || (doc && sp.edit)) && (
            <Card title={doc && sp.edit ? "Modifier" : "Nouveau contenu"}>
              <form action={saveDoc} className="space-y-3">
                {doc && sp.edit && <input type="hidden" name="id" value={doc.id} />}
                <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
                  <input name="title" defaultValue={sp.edit ? doc?.title : ""} placeholder="Titre" required className="input md:col-span-2" />
                  <input name="folder" list="folders" defaultValue={sp.edit ? doc?.folder : sp.folder || "Closing"} className="input" aria-label="Module" />
                  <select name="kind" defaultValue={sp.edit ? doc?.kind : sp.vue === "videos" ? "video" : "doc"} className="input" aria-label="Type"><option value="doc">Document</option><option value="video">Vidéo</option><option value="file">Fichier (PDF, Doc…)</option></select>
                  <datalist id="folders">{folders.map((f) => <option key={f} value={f} />)}</datalist>
                </div>
                <div>
                  <label className="label">Lien de la vidéo ou du fichier (facultatif)</label>
                  <input name="mediaUrl" defaultValue={sp.edit ? doc?.mediaUrl || "" : ""} placeholder="YouTube (même non répertoriée), Vimeo, Loom, Google Drive, Google Docs/Slides, PDF, mp4…" className="input" />
                  <p className="mt-1 text-[11.5px] text-muted">Astuce : dépose tes vidéos et PDF sur Google Drive (partage « Toute personne disposant du lien »), puis colle le lien ici : ils se lisent directement dans l&apos;app.</p>
                </div>
                <textarea name="content" defaultValue={sp.edit ? doc?.content : ""} rows={12} className="input font-mono !text-xs" placeholder={"Résumé, points clés, exercice… (markdown)\n\n## À retenir\n- …"} />
                <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
                  <input name="tags" defaultValue={sp.edit ? doc?.tags.join(", ") : ""} placeholder="tags, séparés, par virgule" className="input md:col-span-3" />
                  <input name="position" type="number" defaultValue={sp.edit ? doc?.position : 0} className="input" aria-label="Ordre dans le module" title="Ordre dans le module" />
                </div>
                <div className="flex gap-2"><Submit>Enregistrer</Submit><Link href={doc ? `/savoir?doc=${doc.id}` : "/savoir"} className="btn-ghost">Annuler</Link></div>
              </form>
            </Card>
          )}

          {doc && !sp.edit && (
            <Card>
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div><h2 className="text-[22px] font-semibold tracking-tight">{doc.title}</h2><div className="mt-1 flex flex-wrap gap-1"><Badge tone="indigo">{doc.folder}</Badge><Badge>{KIND_LABEL[doc.kind] || "Document"}</Badge>{doc.tags.map((t) => <Badge key={t}>{t}</Badge>)}</div></div>
                <div className="flex gap-1"><Link href={qs({ doc: undefined })} className="btn-ghost btn-sm">Fermer</Link><Link href={`/savoir?doc=${doc.id}&edit=1`} className="btn-ghost btn-sm">Modifier</Link><form action={deleteDoc.bind(null, doc.id)}><Submit className="btn-danger" confirm="Supprimer ce contenu ?">Supprimer</Submit></form></div>
              </div>
              {embed && <div className="mb-4"><Player e={embed} title={doc.title} /></div>}
              {doc.content && <Markdown text={doc.content} />}
              {!embed && !doc.content && <Empty>Contenu vide.</Empty>}
            </Card>
          )}

          {visible.length ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((d) => {
                const e = toEmbed(d.mediaUrl);
                return (
                  <Link key={d.id} href={qs({ doc: d.id })} className={cn("card group block !p-3 transition hover:-translate-y-0.5", sp.doc === d.id && "ring-2 ring-[var(--pine)]")}>
                    <div className="relative mb-3 grid aspect-video place-items-center overflow-hidden rounded-[14px] bg-zinc-100">
                      {e?.thumb ? <img src={e.thumb} alt="" className="h-full w-full object-cover" loading="lazy" /> : null}
                      <span className={cn("absolute grid h-12 w-12 place-items-center rounded-full", e?.thumb ? "bg-black/55 text-white" : "text-muted")}>
                        {d.kind === "video" ? <PlayCircle size={30} /> : <FileText size={26} />}
                      </span>
                      {e && <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[10.5px] font-semibold text-white">{e.provider}</span>}
                    </div>
                    <div className="truncate text-[14px] font-semibold">{d.title}</div>
                    <div className="text-[12px] text-muted">{d.folder} · {KIND_LABEL[d.kind] || "Document"} · {dateFr(d.updatedAt)}</div>
                  </Link>
                );
              })}
            </div>
          ) : <Empty>Aucun contenu ici. Ajoute une vidéo de formation ou un document : script de closing, réponses aux objections, process d&apos;onboarding…</Empty>}
        </div>
      </div>
    </>
  );
}
