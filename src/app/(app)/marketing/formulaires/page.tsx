import Link from "next/link";
import { db } from "@/lib/db";
import { PageHeader, Card, Badge, Empty } from "@/components/ui";
import { Submit } from "@/components/forms";
import { saveForm } from "@/app/actions/marketing";
import { appUrl } from "@/lib/config";
import { fmtPct } from "@/lib/utils";

export default async function FormsPage() {
  const forms = await db.form.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { submissions: true } } } });
  return (
    <>
      <PageHeader title="Formulaires & lead magnets" subtitle="Crée des pages de capture pro : la personne remplit, récupère la ressource, et devient un lead tracké dans ton CRM." />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Nouveau formulaire">
          <form action={saveForm} className="space-y-2">
            <input name="title" placeholder="Titre (ex : Le guide des 10 hooks)" required className="input" />
            <textarea name="description" placeholder="Description affichée" rows={2} className="input" />
            <div><label className="label">Champs — 1 par ligne : Libellé | type | * (requis) | options</label>
              <textarea name="fields" rows={5} className="input font-mono !text-xs" defaultValue={"Prénom | text | *\nEmail | email | *\nTon chiffre d'affaires mensuel | select | * | <5k,5-20k,20k+\nTon plus gros blocage | textarea"} /></div>
            <p className="text-[11px] text-zinc-400">Types : text, email, tel, textarea, select, number, url</p>
            <input name="resourceUrl" placeholder="Lien de la ressource à délivrer (PDF, Notion…)" className="input" />
            <input name="thankYou" placeholder="Message de remerciement" className="input" />
            <Submit>Créer</Submit>
          </form>
        </Card>
        <Card title="Mes formulaires" className="lg:col-span-2">
          {forms.length ? <table className="table"><thead><tr><th>Formulaire</th><th>Vues</th><th>Réponses</th><th>Conversion</th><th>Lien public</th></tr></thead><tbody>
            {forms.map((f) => (
              <tr key={f.id}>
                <td><Link href={`/marketing/formulaires/${f.id}`} className="font-medium hover:underline">{f.title}</Link> {!f.active && <Badge tone="red">inactif</Badge>}</td>
                <td>{f.views}</td><td>{f._count.submissions}</td><td>{fmtPct(f._count.submissions, f.views)}</td>
                <td><a href={`/f/${f.slug}`} target="_blank" className="text-xs text-indigo-600 underline">{appUrl()}/f/{f.slug}</a></td>
              </tr>
            ))}
          </tbody></table> : <Empty>Aucun formulaire</Empty>}
        </Card>
      </div>
    </>
  );
}
