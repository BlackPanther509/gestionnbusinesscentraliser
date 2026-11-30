/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { db } from "@/lib/db";
import { PageHeader, Card, Stat, Grid, Badge, Empty, RangePicker, Notice, Bar } from "@/components/ui";
import { BarC } from "@/components/charts";
import { Submit } from "@/components/forms";
import { syncAdsAction, addManualSpendAction, chooseAdAccounts } from "@/app/actions/marketing";
import { listAdAccounts } from "@/lib/integrations/ads";
import { requireUser, isOwner } from "@/lib/auth";
import { acquisition } from "@/lib/acquisition";
import { getConfig } from "@/lib/config";
import { dayKeys } from "@/lib/metrics";
import { eur, num, fmtPct, rangeFrom, dateTimeFr, LEAD_STATUS_LABEL } from "@/lib/utils";

const money = (v: number | null, d = 0) => (v === null ? "—" : eur(v, d));

export default async function AdsPage({ searchParams }: { searchParams: Promise<{ range?: string; notice?: string; error?: string; comptes?: string }> }) {
  const sp = await searchParams;
  const { from, label, days } = rangeFrom(sp.range || "90");
  const [a, accountId, lastRun, adLeads] = await Promise.all([
    acquisition(from),
    getConfig("META_ADS_ACCOUNT_ID"),
    db.agentRun.findFirst({ where: { job: "synchro-ads" }, orderBy: { startedAt: "desc" } }),
    db.lead.findMany({
      where: { createdAt: { gte: from }, OR: [{ medium: "ADS" }, { adId: { not: null } }] },
      orderBy: { createdAt: "desc" }, take: 12,
      select: { id: true, name: true, adName: true, campaignName: true, status: true, createdAt: true, deals: { select: { amountContracted: true, payments: { where: { status: "succeeded" }, select: { amount: true } } } } },
    }),
  ]);

  const me = await requireUser();
  const owner = await isOwner(me);
  const selected = (accountId || "").split(/[\s,;]+/).filter(Boolean).map((x) => (x.startsWith("act_") ? x : `act_${x}`));
  let accounts: Awaited<ReturnType<typeof listAdAccounts>> = [];
  let accountsError = "";
  if (sp.comptes && owner) { try { accounts = await listAdAccounts(); } catch (e) { accountsError = (e as Error).message; } }
  const keys = dayKeys(Math.min(days, 90));
  const chart = keys.map((k) => ({
    jour: k.slice(5).split("-").reverse().join("/"),
    depense: Math.round(a.insights.filter((i) => i.date.toISOString().slice(0, 10) === k).reduce((s, i) => s + i.spend, 0)),
  }));
  const ctr = a.impressions ? fmtPct(a.clicks, a.impressions) : "—";
  const cpc = a.clicks ? eur(a.adsSpend / a.clicks, 2) : "—";
  const maxCash = Math.max(1, ...a.topCreatives.map((c) => c.cash));

  return (
    <>
      <PageHeader title="Ads" subtitle={`Ce que rapporte chaque euro de pub, du clic jusqu'à l'encaissement · ${label}`}>
        <RangePicker base="/marketing/ads" current={sp.range || "90"} />
        {owner && <Link href={sp.comptes ? "/marketing/ads" : "/marketing/ads?comptes=1"} className="btn-ghost">{sp.comptes ? "Fermer" : `Comptes connectés (${selected.length})`}</Link>}
        {accountId && <form action={syncAdsAction}><Submit className="btn" pendingText="Synchro…">Synchroniser Ads Manager</Submit></form>}
      </PageHeader>

      {sp.notice && <Notice tone="green">{sp.notice}</Notice>}
      {sp.error && <Notice tone="red">{sp.error}</Notice>}
      {!accountId && (
        <Notice tone="blue">
          <b>Connecte ton Ads Manager</b> : renseigne l&apos;ID du compte publicitaire et un token dans <Link className="underline" href="/reglages?tab=integrations">Réglages → Intégrations → Publicité Meta</Link>.
          Ajoute ensuite ce paramètre d&apos;URL à tes pubs pour relier chaque lead à sa créa :{" "}
          <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-[12px]">utm_source=facebook&amp;utm_medium=ads&amp;utm_campaign={"{{campaign.name}}"}&amp;utm_content={"{{ad.id}}"}</code>.
          En attendant, tu peux saisir tes dépenses à la main plus bas.
        </Notice>
      )}

      {sp.comptes && owner && (
        <Card title="Choisis les comptes publicitaires à suivre" className="mb-4" action={<span className="text-[12px] text-muted">Classés par dépense sur 90 jours</span>}>
          {accountsError ? <Notice tone="red">{accountsError}</Notice> : (
            <form action={chooseAdAccounts}>
              <div className="grid max-h-[420px] gap-2 overflow-y-auto sm:grid-cols-2">
                {accounts.map((ac) => (
                  <label key={ac.id} className="flex cursor-pointer items-center gap-3 rounded-[14px] border border-zinc-200 px-3 py-2.5 hover:bg-zinc-50">
                    <input type="checkbox" name="account" value={ac.id} defaultChecked={selected.includes(ac.id)} />
                    <span className="min-w-0 flex-1"><span className="block truncate text-[13.5px] font-semibold">{ac.name}</span><span className="block truncate text-[12px] text-muted">{ac.business || "sans business"} · {ac.id.replace("act_", "")}</span></span>
                    <span className={ac.spend90 ? "text-[13px] font-semibold tabular-nums" : "text-[12px] text-muted"}>{ac.spend90 ? `${num(ac.spend90)} ${ac.currency === "EUR" ? "€" : ac.currency}` : "0 dépense"}</span>
                  </label>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-3"><Submit className="btn btn--primary" pendingText="Synchro…">Enregistrer et synchroniser 90 jours</Submit><span className="text-[12px] text-muted">Tu peux en cocher plusieurs : les chiffres s&apos;additionnent.</span></div>
            </form>
          )}
        </Card>
      )}

      <Grid cols={4}>
        <Stat highlight label="Dépense pub" value={eur(a.spend)} hint={a.spendSource ? `Source : ${a.spendSource}` : "Aucune dépense enregistrée"} />
        <Stat label="Leads (déclarés par Meta)" value={num(a.platformLeads)} hint={`${num(a.ads.leads)} rattachés à une pub dans ton CRM`} />
        <Stat label="Coût par lead" value={money(a.unit.cplPlatform ?? a.unit.cpl)} hint={a.unit.cpl !== null ? `${money(a.unit.cpl)} par lead arrivé dans le CRM` : "selon Meta · CRM : ajoute les UTM à tes pubs"} />
        <Stat label="Coût par RDV" value={money(a.unit.perBooked)} hint={`${a.ads.booked} RDV pris`} />
        <Stat label="Coût par appel tenu" value={money(a.unit.perShowed)} hint={`${a.ads.showed} appels tenus`} />
        <Stat label="Coût d'acquisition client" value={money(a.unit.cac)} hint={`${a.ads.won} client(s) signé(s)`} />
        <Stat label="Encaissé grâce aux pubs" value={eur(a.ads.cash)} hint={`${eur(a.ads.contracted)} contractés`} tone={a.ads.cash >= a.spend ? "good" : a.spend ? "bad" : undefined} />
        <Stat label="ROAS" value={a.unit.roas === null ? "—" : `${a.unit.roas.toFixed(2)}×`} hint={a.unit.roasContracted === null ? "Retour sur dépense pub" : `${a.unit.roasContracted.toFixed(2)}× sur le contracté`} tone={a.unit.roas === null ? undefined : a.unit.roas >= 1 ? "good" : "bad"} />
      </Grid>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Dépense par jour" className="lg:col-span-2">
          {a.insights.length ? <BarC data={chart} x="jour" series={[{ key: "depense", label: "Dépense (€)" }]} /> : <Empty>Pas encore de données de dépense sur la période.</Empty>}
        </Card>
        <Card title="Régie">
          <dl className="grid grid-cols-2 gap-y-3 text-[13.5px]">
            <dt className="text-muted">Impressions</dt><dd className="text-right font-semibold tabular-nums">{num(a.impressions)}</dd>
            <dt className="text-muted">Clics</dt><dd className="text-right font-semibold tabular-nums">{num(a.clicks)}</dd>
            <dt className="text-muted">CTR</dt><dd className="text-right font-semibold tabular-nums">{ctr}</dd>
            <dt className="text-muted">CPC</dt><dd className="text-right font-semibold tabular-nums">{cpc}</dd>
            <dt className="text-muted">Lead → client</dt><dd className="text-right font-semibold tabular-nums">{fmtPct(a.ads.won, a.ads.leads)}</dd>
            <dt className="text-muted">Dernière synchro</dt><dd className="text-right">{lastRun ? <Badge tone={lastRun.status === "ERROR" ? "red" : "green"}>{dateTimeFr(lastRun.startedAt)}</Badge> : "—"}</dd>
          </dl>
        </Card>
      </div>

      <Card title="Créas qui ramènent des clients" className="mt-4" action={<span className="text-[12px] text-muted">Classées par € encaissés, puis ventes, puis leads</span>}>
        {a.topCreatives.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {a.topCreatives.slice(0, 12).map((c, i) => (
              <div key={c.adId} className="card !rounded-[18px] !p-3">
                <div className="flex gap-3">
                  {c.thumb ? <img src={c.thumb} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" /> : <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-zinc-100 text-[11px] text-muted">{c.platform}</div>}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">{i < 3 && c.cash > 0 && <Badge tone="green">Top {i + 1}</Badge>}<span className="truncate text-[13.5px] font-semibold">{c.name}</span></div>
                    <div className="truncate text-[12px] text-muted">{c.campaign || "—"}</div>
                    <div className="mt-1 text-[12px] text-muted">{eur(c.spend)} dépensés · {c.platformLeads} leads Meta · {c.leads} CRM · {c.won} ventes</div>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[12px]">
                  <div><div className="text-muted">CPL</div><div className="font-semibold tabular-nums">{c.spend && (c.platformLeads || c.leads) ? eur(c.spend / (c.platformLeads || c.leads), 2) : "—"}</div></div>
                  <div><div className="text-muted">CAC</div><div className="font-semibold tabular-nums">{c.won && c.spend ? eur(c.spend / c.won) : "—"}</div></div>
                  <div><div className="text-muted">Encaissé</div><div className="font-semibold tabular-nums">{eur(c.cash)}</div></div>
                </div>
                <div className="mt-2"><Bar value={c.cash} max={maxCash} tone="green" /></div>
              </div>
            ))}
          </div>
        ) : <Empty>Les créas apparaîtront ici après la première synchro, ou dès qu&apos;un lead arrive avec <code>utm_content</code> = ID de la pub.</Empty>}
      </Card>

      <Card title="Campagnes" className="mt-4" action={<span className="text-[12px] text-muted">{label}</span>}>
        {a.campaigns.length ? (
          <div className="overflow-x-auto"><table className="table"><thead><tr><th>Campagne</th><th>Pubs</th><th>Dépense</th><th>Impressions</th><th>Clics</th><th>CTR</th><th>CPC</th><th>Leads Meta</th><th>Coût / lead</th><th>Leads CRM</th><th>Ventes</th><th>CAC</th><th>Encaissé</th><th>ROAS</th></tr></thead><tbody>
            {a.campaigns.map((c) => (
              <tr key={c.name}>
                <td className="font-medium">{c.name}</td><td>{c.ads}</td><td className="font-semibold">{eur(c.spend, 2)}</td><td>{num(c.impressions)}</td><td>{num(c.clicks)}</td>
                <td>{c.impressions ? fmtPct(c.clicks, c.impressions) : "—"}</td><td>{c.clicks ? eur(c.spend / c.clicks, 2) : "—"}</td>
                <td>{c.platformLeads}</td><td className="font-semibold">{c.platformLeads ? eur(c.spend / c.platformLeads, 2) : "—"}</td><td>{c.leads}</td>
                <td>{c.won}</td><td>{c.won ? eur(c.spend / c.won) : "—"}</td><td className="font-semibold">{eur(c.cash)}</td><td>{c.spend ? `${(c.cash / c.spend).toFixed(2)}×` : "—"}</td>
              </tr>
            ))}
          </tbody></table></div>
        ) : <Empty>Aucune campagne sur la période. Essaie « 12 mois » ou « Tout », ou vérifie les comptes connectés.</Empty>}
      </Card>

      <Card title="Toutes les pubs" className="mt-4">
        {a.topCreatives.length ? (
          <div className="max-h-[480px] overflow-auto"><table className="table"><thead><tr><th>Pub</th><th>Campagne</th><th>Dépense</th><th>Impressions</th><th>Clics</th><th>CTR</th><th>Leads Meta</th><th>Coût / lead</th><th>Leads CRM</th><th>Ventes</th><th>Encaissé</th></tr></thead><tbody>
            {[...a.topCreatives].sort((x, y) => y.spend - x.spend).map((c) => (
              <tr key={c.adId}>
                <td className="max-w-[240px] truncate font-medium">{c.name}</td><td className="max-w-[180px] truncate">{c.campaign || "—"}</td><td className="font-semibold">{eur(c.spend, 2)}</td><td>{num(c.impressions)}</td><td>{num(c.clicks)}</td>
                <td>{c.impressions ? fmtPct(c.clicks, c.impressions) : "—"}</td><td>{c.platformLeads}</td><td className="font-semibold">{c.platformLeads ? eur(c.spend / c.platformLeads, 2) : "—"}</td><td>{c.leads}</td><td>{c.won}</td><td>{eur(c.cash)}</td>
              </tr>
            ))}
          </tbody></table></div>
        ) : <Empty>Aucune pub sur la période.</Empty>}
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Ajouter une dépense">
          <p className="mb-3 text-[12.5px] text-muted">Pour Google, TikTok, LinkedIn Ads ou un partenariat : la dépense entre dans le coût par lead, le CAC et le ROAS.</p>
          <form action={addManualSpendAction} className="grid grid-cols-2 gap-3">
            <div><label className="label">Régie</label><select name="platform" className="input">{["GOOGLE", "TIKTOK", "LINKEDIN", "META", "OTHER"].map((p) => <option key={p} value={p}>{p === "OTHER" ? "Autre" : p.charAt(0) + p.slice(1).toLowerCase()}</option>)}</select></div>
            <div><label className="label">Date</label><input type="date" name="date" className="input" defaultValue={new Date().toISOString().slice(0, 10)} /></div>
            <div className="col-span-2"><label className="label">Campagne</label><input name="campaign" required className="input" placeholder="Google · Recherche marque" /></div>
            <div><label className="label">Montant (€)</label><input name="spend" required inputMode="decimal" className="input" placeholder="250" /></div>
            <div><label className="label">Leads régie</label><input name="leads" inputMode="numeric" className="input" placeholder="0" /></div>
            <div className="col-span-2"><Submit className="btn btn--primary w-full" pendingText="Ajout…">Ajouter la dépense</Submit></div>
          </form>
        </Card>
      </div>

      <Card title="Derniers leads venus des pubs" className="mt-4">
        {adLeads.length ? (
          <div className="overflow-x-auto"><table className="table"><thead><tr><th>Prospect</th><th>Créa</th><th>Campagne</th><th>Étape</th><th>Arrivé</th><th>Valeur</th></tr></thead><tbody>
            {adLeads.map((l) => {
              const cash = l.deals.flatMap((d) => d.payments).reduce((s, p) => s + p.amount, 0);
              const contracted = l.deals.reduce((s, d) => s + d.amountContracted, 0);
              return (
                <tr key={l.id}><td className="font-medium"><Link className="hover:underline" href={`/prospection/leads/${l.id}`}>{l.name}</Link></td><td>{l.adName || "—"}</td><td>{l.campaignName || "—"}</td><td><Badge>{LEAD_STATUS_LABEL[l.status] || l.status}</Badge></td><td>{dateTimeFr(l.createdAt)}</td><td className="font-semibold">{contracted ? `${eur(cash)} / ${eur(contracted)}` : "—"}</td></tr>
              );
            })}
          </tbody></table></div>
        ) : <Empty>Aucun lead rattaché à une pub sur la période.</Empty>}
      </Card>
    </>
  );
}
