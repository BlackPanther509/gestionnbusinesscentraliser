import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { PageHeader, Card, Stat, Grid, Empty } from "@/components/ui";
import { BarC } from "@/components/charts";
import { Submit, CopyField } from "@/components/forms";
import { saveForm, deleteForm } from "@/app/actions/marketing";
import { appUrl } from "@/lib/config";
import { dateTimeFr, fmtPct, groupCount } from "@/lib/utils";
import { dayKeys } from "@/lib/metrics";

type Field = { id: string; label: string; type: string; required: boolean; options: string[] };

export default async function FormDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const form = await db.form.findUnique({ where: { id }, include: { submissions: { orderBy: { createdAt: "desc" }, include: { lead: true } } } });
  if (!form) notFound();
  const fields = form.fields as Field[];
  const subs = form.submissions;
  const days = dayKeys(30).map((k) => ({ jour: k.slice(8), reponses: subs.filter((s) => s.createdAt.toISOString().slice(0, 10) === k).length }));
  const selects = fields.filter((f) => f.type === "select");
  const url = `${appUrl()}/f/${form.slug}`;
  return (
    <>
      <PageHeader title={form.title} subtitle="Statistiques et réponses">
        <Link href="/marketing/formulaires" className="btn-ghost">← Retour</Link>
        <a href={`/f/${form.slug}`} target="_blank" className="btn">Voir la page ↗</a>
      </PageHeader>
      <div className="mb-4"><CopyField value={url} /><p className="mt-1 text-xs text-zinc-400">Astuce : partage-le via un <Link className="underline" href="/marketing/liens">lien de tracking</Link> pour savoir quelle source amène les leads (ajoute ?utm_campaign=slug-du-lien).</p></div>
      <Grid cols={4}>
        <Stat label="Vues" value={form.views} /><Stat label="Réponses" value={subs.length} />
        <Stat label="Taux de conversion" value={fmtPct(subs.length, form.views)} /><Stat label="Leads devenus RDV" value={subs.filter((s) => s.lead && ["BOOKED", "WON"].includes(s.lead.status)).length} />
      </Grid>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Réponses / jour (30 j)" className="lg:col-span-2"><BarC data={days} x="jour" series={[{ key: "reponses", label: "Réponses" }]} height={200} /></Card>
        <Card title="Répartition des réponses">
          {selects.length ? selects.map((f) => (
            <div key={f.id} className="mb-3"><div className="mb-1 text-xs font-medium">{f.label}</div>
              {groupCount(subs, (s) => (s.data as Record<string, string>)[f.label]).map(([k, v]) => <div key={k} className="flex justify-between text-sm"><span>{k}</span><span className="text-zinc-500">{v} · {fmtPct(v, subs.length)}</span></div>)}
            </div>
          )) : <Empty>Ajoute des champs « select » pour voir les stats</Empty>}
        </Card>
      </div>
      <Card title={`Réponses (${subs.length})`} className="mt-4">
        {subs.length ? <div className="overflow-x-auto"><table className="table"><thead><tr><th>Date</th>{fields.map((f) => <th key={f.id}>{f.label}</th>)}<th>Source</th><th>Lead</th></tr></thead><tbody>
          {subs.map((s) => (
            <tr key={s.id}><td className="whitespace-nowrap text-zinc-500">{dateTimeFr(s.createdAt)}</td>{fields.map((f) => <td key={f.id} className="max-w-xs">{(s.data as Record<string, string>)[f.label]}</td>)}
              <td className="text-xs">{(s.utm as Record<string, string> | null)?.campaign || (s.utm as Record<string, string> | null)?.source || "direct"}</td>
              <td>{s.lead && <Link href={`/prospection/leads/${s.lead.id}`} className="text-indigo-600 underline">fiche</Link>}</td></tr>
          ))}
        </tbody></table></div> : <Empty>Pas encore de réponse</Empty>}
      </Card>
      <Card title="Modifier" className="mt-4">
        <form action={saveForm} className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <input type="hidden" name="id" value={form.id} />
          <div><label className="label">Titre</label><input name="title" defaultValue={form.title} className="input" /></div>
          <div><label className="label">Ressource</label><input name="resourceUrl" defaultValue={form.resourceUrl || ""} className="input" /></div>
          <div className="md:col-span-2"><label className="label">Description</label><textarea name="description" defaultValue={form.description} rows={2} className="input" /></div>
          <div className="md:col-span-2"><label className="label">Champs (Libellé | type | * | options) — modifier un libellé crée une nouvelle colonne</label><textarea name="fields" rows={5} className="input font-mono !text-xs" defaultValue={fields.map((f) => [f.label, f.type, f.required ? "*" : "", f.options?.join(",")].join(" | ").replace(/( \| )+$/, "")).join("\n")} /></div>
          <div><label className="label">Message de remerciement</label><input name="thankYou" defaultValue={form.thankYou} className="input" /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={form.active} /> Actif</label>
          <div className="flex gap-2"><Submit>Enregistrer</Submit></div>
        </form>
        <form action={deleteForm.bind(null, form.id)} className="mt-3"><Submit className="btn-danger" confirm="Supprimer le formulaire et ses réponses ?">Supprimer le formulaire</Submit></form>
      </Card>
    </>
  );
}
