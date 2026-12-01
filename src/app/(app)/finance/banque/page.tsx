import { db } from "@/lib/db";
import { PageHeader, Card, Badge, Empty, Notice, Stat, Grid, RangePicker } from "@/components/ui";
import { BarC, PieC } from "@/components/charts";
import { spending, fxToEur } from "@/lib/comptable";
import { Comptable } from "./comptable";
import { Submit } from "@/components/forms";
import { importCsvAction, deleteBankAccount, syncMercuryAction, syncAirwallexAction, sendWeeklyReportAction, recategorizeAction } from "@/app/actions/finance";
import { getConfig } from "@/lib/config";
import { eur, dateTimeFr, dateFr, catColor } from "@/lib/utils";

export default async function BankPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; notice?: string; range?: string }> }) {
  const sp = await searchParams;
  const accounts = await db.bankAccount.findMany({ include: { _count: { select: { transactions: true } } } });
  const airwallex = await getConfig("AIRWALLEX_API_KEY");
  const mercury = await getConfig("MERCURY_API_TOKEN");
  const days = ({ "7": 7, "30": 30, "90": 90, "365": 365, all: 1095 } as Record<string, number>)[sp.range || "30"] || 30;
  const [s, ai] = await Promise.all([spending(days), getConfig("ANTHROPIC_API_KEY")]);
  let balanceEur = 0;
  for (const a of accounts) if (a.balance != null) balanceEur += a.balance * (await fxToEur(a.currency));
  return (
    <>
      <PageHeader title="Banque & dépenses" subtitle="Tes comptes Mercury et Airwallex, toutes tes dépenses pro et perso analysées, et ton comptable IA. Réservé au propriétaire.">
        <RangePicker base="/finance/banque" current={sp.range || "30"} />
        {mercury && <form action={syncMercuryAction}><Submit className="btn" pendingText="Synchro Mercury…">↻ Synchroniser Mercury</Submit></form>}
        {airwallex && <form action={syncAirwallexAction}><Submit className="btn" pendingText="Synchro Airwallex…">↻ Synchroniser Airwallex</Submit></form>}
      </PageHeader>
      {sp.ok && <Notice tone="green">{sp.ok} élément(s) importé(s) ✔</Notice>}
      {sp.error && <Notice tone="red">{sp.error}</Notice>}
      {sp.notice && <Notice tone="green">{sp.notice}</Notice>}

      <Grid cols={6}>
        <Stat highlight label="Solde total (en €)" value={eur(balanceEur)} hint={`${accounts.length} compte(s)`} />
        <Stat label="Dépenses" value={eur(s.total)} hint={`sur ${days === 1095 ? "3 ans" : `${days} j`}`} tone="bad" />
        <Stat label="dont perso" value={eur(s.personal)} hint={s.total ? `${Math.round((s.personal / s.total) * 100)} % des dépenses` : undefined} />
        <Stat label="dont pro" value={eur(s.business)} />
        <Stat label="Abonnements / mois" value={eur(s.subsMonthly)} hint={`${s.subs.length} détecté(s)`} tone={s.subsMonthly ? "warn" : undefined} />
        <Stat label="Entrées" value={eur(s.income)} tone="good" />
      </Grid>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card title="Dépenses par catégorie" className="lg:col-span-2">
          {s.categories.length ? (<>
            <PieC data={s.categories.map((c) => ({ name: c.name, value: c.value }))} colors={s.categories.map((c) => c.color)} height={260} />
            <ul className="mt-2 space-y-1.5">{s.categories.map((c) => (
              <li key={c.name} className="flex items-center justify-between gap-2 text-[13px]">
                <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} aria-hidden="true" />{c.name}{c.personal && <span className="text-[11px] text-muted">perso</span>}</span>
                <b className="tabular-nums">{eur(c.value)}</b>
              </li>
            ))}</ul>
          </>) : <Empty>Aucune dépense sur la période. Importe tes comptes Mercury ou Airwallex ci-dessous.</Empty>}
          {s.uncategorized > 0 && <p className="mt-2 text-[12px] text-muted">{s.uncategorized} opération(s) pas encore catégorisée(s).</p>}
        </Card>
        <Card title="Dépenses par mois et par catégorie (12 mois)" className="lg:col-span-3">
          {s.topCats.length ? <BarC stacked height={340} data={s.monthly} x="mois" series={s.topCats.map((c) => ({ key: c, label: c, color: catColor(c) }))} /> : <Empty>Le graphique apparaîtra après l&apos;import de tes opérations.</Empty>}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card title="Ton comptable IA" className="lg:col-span-3" action={<form action={sendWeeklyReportAction}><Submit className="btn-ghost btn-sm" pendingText="Envoi…">Envoyer le compte rendu maintenant</Submit></form>}>
          <Comptable ready={!!ai} />
          <p className="mt-2 text-[11.5px] text-muted">Chaque lundi à 7 h, tu reçois par email le compte rendu de la semaine : toutes les opérations jour par jour, les totaux par catégorie et ses conseils.</p>
        </Card>
        <div className="space-y-4 lg:col-span-2">
          <Card title="Abonnements détectés" action={<span className="text-[12px] font-semibold">{eur(s.subsMonthly)}/mois</span>}>
            {s.subs.length ? <ul className="divide-y divide-zinc-200">{s.subs.slice(0, 10).map((x) => (
              <li key={x.merchant} className="flex items-center justify-between gap-2 py-2 text-[13px]">
                <span className="min-w-0"><span className="block truncate font-semibold capitalize">{x.merchant}</span><span className="text-[11.5px] text-muted">prochain vers le {dateFr(x.next)} · {x.category}</span></span>
                <b className="tabular-nums">{eur(x.monthly, 2)}</b>
              </li>
            ))}</ul> : <Empty>Aucun abonnement récurrent repéré pour l&apos;instant.</Empty>}
          </Card>
          <Card title="Où part ton argent" action={<form action={recategorizeAction}><Submit className="btn-ghost btn-sm" pendingText="Analyse…" confirm="Relancer la catégorisation automatique ? Tes catégories choisies à la main sont gardées.">Recatégoriser</Submit></form>}>
            {s.merchants.length ? <ul className="space-y-1.5">{s.merchants.slice(0, 10).map((m) => (
              <li key={m.merchant} className="flex items-center justify-between gap-2 text-[13px]">
                <span className="flex min-w-0 items-center gap-2"><i className="h-2 w-2 shrink-0 rounded-full" style={{ background: catColor(m.category) }} aria-hidden="true" /><span className="truncate capitalize">{m.merchant}</span><span className="text-[11px] text-muted">×{m.count}</span></span>
                <b className="tabular-nums">{eur(m.total)}</b>
              </li>
            ))}</ul> : <Empty>—</Empty>}
          </Card>
        </div>
      </div>

      <Card title="Dernières dépenses" className="mt-4" action={<a href="/finance/transactions" className="btn-ghost btn-sm">Toutes les opérations</a>}>
        {s.txs.length ? <div className="overflow-x-auto"><table className="table"><thead><tr><th>Date</th><th>Libellé</th><th>Catégorie</th><th>Compte</th><th className="text-right">Montant</th></tr></thead><tbody>
          {s.txs.slice(0, 15).map((t) => (
            <tr key={t.id}><td className="whitespace-nowrap">{dateFr(t.date)}</td><td className="max-w-[320px] truncate">{t.label}</td>
              <td><span className="spill"><i style={{ background: catColor(t.category) }} />{t.category}</span></td><td className="text-[12px] text-muted">{t.account}</td>
              <td className="whitespace-nowrap text-right font-semibold tabular-nums">{eur(t.eur, 2)}{t.currency !== "EUR" && <div className="text-[11px] font-normal text-muted">{t.amount} {t.currency}</div>}</td></tr>
          ))}
        </tbody></table></div> : <Empty>Aucune dépense sur la période.</Empty>}
      </Card>

      <h2 className="mb-3 mt-8 text-[20px] font-semibold tracking-tight">Comptes bancaires</h2>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Comptes connectés" className="lg:col-span-2">
          {accounts.length ? <table className="table"><thead><tr><th>Compte</th><th>Source</th><th>Solde</th><th>Opérations</th><th>Synchro</th><th></th></tr></thead><tbody>
            {accounts.map((a) => <tr key={a.id}><td className="font-medium">{a.name}<div className="text-xs text-zinc-400">{a.iban}</div></td><td><Badge>{a.provider}</Badge></td><td className="font-semibold">{a.balance != null ? new Intl.NumberFormat("fr-FR", { style: "currency", currency: a.currency || "EUR" }).format(a.balance) : "—"}</td><td>{a._count.transactions}</td><td className="text-xs">{dateTimeFr(a.lastSyncAt)}{a.syncError && <div className="text-red-600">{a.syncError}</div>}</td><td><form action={deleteBankAccount.bind(null, a.id)}><Submit className="btn-danger" confirm="Retirer ce compte ? (les transactions sont conservées)">✕</Submit></form></td></tr>)}
          </tbody></table> : <Empty>Aucun compte</Empty>}
        </Card>
        <div className="space-y-4">
          <Card title="Mercury">
            {mercury ? (
              <div className="space-y-2 text-sm">
                <p className="text-muted">Jeton Mercury enregistré. Tes comptes, soldes et opérations se mettent à jour chaque jour, ou maintenant avec le bouton.</p>
                <form action={syncMercuryAction}><Submit className="btn w-full" pendingText="Synchro…">Importer mes comptes Mercury</Submit></form>
              </div>
            ) : (
              <div className="space-y-2 text-sm text-muted">
                <p>1. Sur <b>app.mercury.com</b> → Settings → <b>API Tokens</b> → Add token → choisis <b>Read Only</b>.</p>
                <p>2. Copie le jeton (il commence par <code>secret-token:</code>) et colle-le dans <a className="underline" href="/reglages?tab=integrations">Réglages → Intégrations → Banque Mercury</a>.</p>
                <p>3. Reviens ici et clique « Importer mes comptes Mercury ». Lecture seule : l&apos;app ne peut faire aucun virement.</p>
              </div>
            )}
          </Card>
          <Card title="Airwallex">
            {airwallex ? (
              <div className="space-y-2 text-sm">
                <p className="text-muted">Clé Airwallex enregistrée. Un compte par devise (EUR, USD…) avec son solde ; les paiements carte ne sont comptés qu&apos;une fois.</p>
                <form action={syncAirwallexAction}><Submit className="btn w-full" pendingText="Synchro…">Importer mes comptes Airwallex</Submit></form>
              </div>
            ) : (
              <div className="space-y-2 text-sm text-muted">
                <p>1. Sur <b>webapp.airwallex.com</b> → Paramètres → <b>Développeur</b> → <b>Clés API</b> → Créer une clé restreinte avec la lecture des <b>soldes (Balances)</b>.</p>
                <p>2. Colle le <b>Client ID</b> et la <b>clé API</b> dans <a className="underline" href="/reglages?tab=integrations">Réglages → Intégrations → Banque Airwallex</a>.</p>
                <p>3. Reviens ici et clique « Importer mes comptes Airwallex ».</p>
              </div>
            )}
          </Card>
          <Card title="Importer un relevé CSV">
            <form action={importCsvAction} className="space-y-2">
              <input name="account" placeholder="Nom du compte" defaultValue="Import CSV" className="input" />
              <input type="file" name="file" accept=".csv,text/csv" required className="input" />
              <Submit>Importer</Submit>
              <p className="text-xs text-zinc-500">Colonnes détectées : date, libellé, montant (ou débit/crédit). Séparateur ; ou ,</p>
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}
