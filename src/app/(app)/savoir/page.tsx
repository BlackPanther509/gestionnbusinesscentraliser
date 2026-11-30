import Link from "next/link";
import { db } from "@/lib/db";
import { PageHeader, Card, Empty, Markdown, Badge } from "@/components/ui";
import { Submit } from "@/components/forms";
import { saveDoc, deleteDoc } from "@/app/actions/savoir";
import { dateFr, cn } from "@/lib/utils";

const DEFAULT_FOLDERS = ["Offres", "Closing", "Setting", "Prospection", "Contenu", "Delivery", "Process", "Entreprise"];

export default async function KnowledgePage({ searchParams }: { searchParams: Promise<{ folder?: string; doc?: string; edit?: string; new?: string; q?: string }> }) {
  const sp = await searchParams;
  const docs = await db.knowledgeDoc.findMany({ orderBy: [{ folder: "asc" }, { title: "asc" }], select: { id: true, folder: true, title: true, updatedAt: true, tags: true } });
  const folders = [...new Set([...DEFAULT_FOLDERS, ...docs.map((d) => d.folder)])];
  const q = sp.q?.toLowerCase();
  const matching = q ? (await db.knowledgeDoc.findMany({ where: { OR: [{ title: { contains: q, mode: "insensitive" } }, { content: { contains: q, mode: "insensitive" } }] }, select: { id: true } })).map((d) => d.id) : null;
  const visible = docs.filter((d) => (!sp.folder || d.folder === sp.folder) && (!matching || matching.includes(d.id)));
  const doc = sp.doc ? await db.knowledgeDoc.findUnique({ where: { id: sp.doc } }) : null;
  const editing = sp.edit === "1" || sp.new === "1";
  return (
    <>
      <PageHeader title="Base de connaissances" subtitle="Le cerveau de l'entreprise : scripts, objections, offres, process. L'équipe s'y réfère, et l'IA s'en sert comme contexte (réponses aux prospects, analyse d'appels, idées de contenu, assistant).">
        <Link href={`/savoir?new=1${sp.folder ? `&folder=${encodeURIComponent(sp.folder)}` : ""}`} className="btn">+ Nouveau document</Link>
      </PageHeader>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[220px_280px_1fr]">
        <Card className="!p-3">
          <form className="mb-2"><input name="q" defaultValue={sp.q} placeholder="Rechercher…" className="input" /></form>
          <Link href="/savoir" className={cn("block rounded px-2 py-1.5 text-sm", !sp.folder && "bg-zinc-100 font-medium")}>📚 Tout ({docs.length})</Link>
          {folders.map((f) => <Link key={f} href={`/savoir?folder=${encodeURIComponent(f)}`} className={cn("flex justify-between rounded px-2 py-1.5 text-sm", sp.folder === f && "bg-zinc-100 font-medium")}><span>📁 {f}</span><span className="text-zinc-400">{docs.filter((d) => d.folder === f).length}</span></Link>)}
        </Card>
        <Card className="!p-3">
          {visible.length ? visible.map((d) => (
            <Link key={d.id} href={`/savoir?doc=${d.id}${sp.folder ? `&folder=${encodeURIComponent(sp.folder)}` : ""}`} className={cn("block rounded px-2 py-2 text-sm hover:bg-zinc-50", sp.doc === d.id && "bg-indigo-50")}>
              <div className="font-medium">{d.title}</div><div className="text-xs text-zinc-400">{d.folder} · {dateFr(d.updatedAt)}</div>
            </Link>
          )) : <Empty>Aucun document</Empty>}
        </Card>
        <Card>
          {editing || (doc && sp.edit) ? (
            <form action={saveDoc} className="space-y-3">
              {doc && sp.edit && <input type="hidden" name="id" value={doc.id} />}
              <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                <input name="title" defaultValue={sp.edit ? doc?.title : ""} placeholder="Titre" required className="input md:col-span-2" />
                <input name="folder" list="folders" defaultValue={sp.edit ? doc?.folder : sp.folder || "Closing"} className="input" />
                <datalist id="folders">{folders.map((f) => <option key={f} value={f} />)}</datalist>
              </div>
              <textarea name="content" defaultValue={sp.edit ? doc?.content : ""} rows={22} className="input font-mono !text-xs" placeholder={"# Script d'appel découverte\n\n## 1. Intro\n- …\n\n**Objection prix** : …"} />
              <input name="tags" defaultValue={sp.edit ? doc?.tags.join(", ") : ""} placeholder="tags, séparés, par virgule" className="input" />
              <div className="flex gap-2"><Submit>Enregistrer</Submit><Link href={doc ? `/savoir?doc=${doc.id}` : "/savoir"} className="btn-ghost">Annuler</Link></div>
            </form>
          ) : doc ? (
            <>
              <div className="mb-3 flex items-start justify-between gap-2"><div><h2 className="text-lg font-semibold">{doc.title}</h2><div className="mt-1 flex gap-1"><Badge tone="indigo">{doc.folder}</Badge>{doc.tags.map((t) => <Badge key={t}>{t}</Badge>)}</div></div>
                <div className="flex gap-1"><Link href={`/savoir?doc=${doc.id}&edit=1`} className="btn-ghost btn-sm">Modifier</Link><form action={deleteDoc.bind(null, doc.id)}><Submit className="btn-danger" confirm="Supprimer ce document ?">Supprimer</Submit></form></div></div>
              <Markdown text={doc.content} />
            </>
          ) : <Empty>Sélectionne ou crée un document. Astuce : commence par tes offres, ton script de closing, tes réponses aux objections et ton script de setting.</Empty>}
        </Card>
      </div>
    </>
  );
}
