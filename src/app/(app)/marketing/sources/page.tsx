import { PageHeader, Card, RangePicker, Bar } from "@/components/ui";
import { BarC } from "@/components/charts";
import { attribution } from "@/lib/metrics";
import { acquisition } from "@/lib/acquisition";
import Link from "next/link";
import { eur, fmtPct, rangeFrom, PLATFORM_LABEL } from "@/lib/utils";

type Row = Awaited<ReturnType<typeof attribution>>["bySource"][number];

function T({ rows, label }: { rows: Row[]; label: (k: string) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.cash));
  return (
    <div className="overflow-x-auto"><table className="table"><thead><tr><th>Source</th><th>Leads</th><th>RDV</th><th>Tenus</th><th>Ventes</th><th>Lead→vente</th><th>Contracté</th><th>Encaissé</th><th>Valeur / lead</th><th className="w-32"></th></tr></thead><tbody>
      {rows.map((r) => (
        <tr key={r.key}><td className="font-medium">{label(r.key)}</td><td>{r.leads}</td><td>{r.booked}</td><td>{r.showed}</td><td>{r.won}</td><td>{fmtPct(r.won, r.leads)}</td><td>{eur(r.contracted)}</td><td className="font-semibold">{eur(r.cash)}</td><td>{eur(r.leads ? r.cash / r.leads : 0)}</td><td><Bar value={r.cash} max={max} tone="green" /></td></tr>
      ))}
    </tbody></table></div>
  );
}

export default async function SourcesPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range } = await searchParams;
  const { from, label } = rangeFrom(range || "90");
  const [a, acq] = await Promise.all([attribution(from), acquisition(from)]);
  return (
    <>
      <PageHeader title="Sources d'acquisition" subtitle={`D'où viennent les leads… et surtout l'argent · ${label} (par date de création du lead)`}>
        <RangePicker base="/marketing/sources" current={range || "90"} />
      </PageHeader>
      <Card title="Payant (Ads) et organique : ce que rapporte chaque canal" className="mb-4" action={<Link href="/marketing/ads" className="btn-ghost btn-sm">Détail Ads →</Link>}>
        <div className="overflow-x-auto"><table className="table"><thead><tr><th>Canal</th><th>Dépense</th><th>Leads</th><th>RDV</th><th>Ventes</th><th>Coût / lead</th><th>CAC</th><th>Encaissé</th><th>Rentabilité</th></tr></thead><tbody>
          {acq.byChannel.map((r) => (
            <tr key={r.key}><td className="font-medium">{r.key}</td><td>{r.spend ? eur(r.spend) : "—"}</td><td>{r.leads}</td><td>{r.booked}</td><td>{r.won}</td><td>{r.spend && r.leads ? eur(r.spend / r.leads) : "—"}</td><td>{r.spend && r.won ? eur(r.spend / r.won) : "—"}</td><td className="font-semibold">{eur(r.cash)}</td><td>{r.spend ? `${eur(r.cash - r.spend)} · ROAS ${(r.cash / r.spend).toFixed(2)}×` : "organique"}</td></tr>
          ))}
        </tbody></table></div>
      </Card>
      <Card title="Cash encaissé par canal" className="mb-4">
        <BarC data={a.bySource.map((r) => ({ canal: PLATFORM_LABEL[r.key] || r.key, cash: r.cash, contracte: r.contracted }))} x="canal" series={[{ key: "contracte", label: "Contracté" }, { key: "cash", label: "Encaissé", color: "#2f7a52" }]} />
      </Card>
      <Card title="Par canal" className="mb-4"><T rows={a.bySource} label={(k) => PLATFORM_LABEL[k] || k} /></Card>
      <Card title="Par canal × emplacement (bio, setting, post, formulaire…)" className="mb-4"><T rows={a.byMedium} label={(k) => { const [c, m] = k.split(" · "); return `${PLATFORM_LABEL[c] || c} · ${m}`; }} /></Card>
      <Card title="Par lien de tracking (et setter)"><T rows={a.byLink} label={(k) => k} /></Card>
    </>
  );
}
