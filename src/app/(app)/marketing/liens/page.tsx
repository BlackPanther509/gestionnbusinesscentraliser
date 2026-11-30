import { db } from "@/lib/db";
import { PageHeader, Card, Badge, Empty } from "@/components/ui";
import { Submit, CopyField } from "@/components/forms";
import { saveLink, deleteLink } from "@/app/actions/marketing";
import { appUrl } from "@/lib/config";
import { eur, fmtPct, PLATFORM_LABEL, CHANNEL_OPTIONS } from "@/lib/utils";

const MEDIUMS = ["BIO", "SETTING", "POST", "STORY", "ADS", "EMAIL", "PARTENAIRE", "OTHER"];

export default async function LinksPage() {
  const [links, users] = await Promise.all([
    db.trackingLink.findMany({ orderBy: { createdAt: "desc" }, include: { owner: true, leads: { include: { appointments: true, deals: { include: { payments: true } } } } } }),
    db.user.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  const base = appUrl();
  return (
    <>
      <PageHeader title="Liens de tracking" subtitle="Un lien par emplacement (bio, setter, post, pub…) : clics → leads → RDV → ventes → cash, attribués automatiquement." />
      <Card title="Nouveau lien" className="mb-4">
        <form action={saveLink} className="grid grid-cols-2 gap-3 md:grid-cols-6">
          <div className="col-span-2"><label className="label">Nom</label><input name="name" required placeholder="Lien bio Instagram" className="input" /></div>
          <div className="col-span-2"><label className="label">Destination (ton Calendly, formulaire, page de vente…)</label><input name="destination" required placeholder="https://calendly.com/toi/appel" className="input" /></div>
          <div><label className="label">Source</label><select name="source" className="input">{CHANNEL_OPTIONS.map((p) => <option key={p} value={p}>{PLATFORM_LABEL[p]}</option>)}</select></div>
          <div><label className="label">Emplacement</label><select name="medium" className="input">{MEDIUMS.map((m) => <option key={m}>{m}</option>)}</select></div>
          <div><label className="label">Slug (optionnel)</label><input name="slug" className="input" placeholder="ig-bio" /></div>
          <div><label className="label">Setter / propriétaire</label><select name="ownerId" className="input"><option value="">—</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
          <div className="col-span-2"><label className="label">Campagne</label><input name="campaign" className="input" /></div>
          <div className="col-span-2 flex items-end"><Submit>Créer le lien</Submit></div>
        </form>
        <p className="mt-3 text-xs text-zinc-500">Le lien ajoute <code>utm_source / utm_medium / utm_campaign</code> à la destination. Calendly et les formulaires de l&apos;app les relaient : chaque RDV / lead est rattaché au bon lien et au bon setter.</p>
      </Card>
      <Card title={`Liens (${links.length})`}>
        {links.length ? <div className="overflow-x-auto"><table className="table"><thead><tr><th>Lien</th><th>URL à partager</th><th>Clics</th><th>Leads</th><th>RDV</th><th>Ventes</th><th>Cash</th><th>Clic→lead</th><th></th></tr></thead><tbody>
          {links.map((l) => {
            const booked = l.leads.filter((x) => x.appointments.length).length;
            const won = l.leads.filter((x) => x.deals.length).length;
            const cash = l.leads.flatMap((x) => x.deals.flatMap((d) => d.payments)).filter((p) => p.status === "succeeded").reduce((s, p) => s + p.amount, 0);
            return (
              <tr key={l.id}>
                <td><div className="font-medium">{l.name}</div><div className="flex gap-1 pt-1"><Badge tone="indigo">{PLATFORM_LABEL[l.source]}</Badge><Badge>{l.medium}</Badge>{l.owner && <Badge tone="purple">{l.owner.name}</Badge>}</div></td>
                <td className="min-w-72"><CopyField value={`${base}/l/${l.slug}`} /></td>
                <td>{l.clicks}</td><td>{l.leads.length}</td><td>{booked}</td><td>{won}</td><td className="font-medium">{eur(cash)}</td><td>{fmtPct(l.leads.length, l.clicks)}</td>
                <td><form action={deleteLink.bind(null, l.id)}><Submit className="btn-danger" confirm="Supprimer ce lien ?">✕</Submit></form></td>
              </tr>
            );
          })}
        </tbody></table></div> : <Empty>Crée ton premier lien (ex : lien en bio Instagram vers ton Calendly)</Empty>}
      </Card>
    </>
  );
}
