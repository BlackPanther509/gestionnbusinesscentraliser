import { db } from "@/lib/db";
import { PageHeader, Card, Badge, Empty, Notice } from "@/components/ui";
import { Submit } from "@/components/forms";
import { connectBank, syncBankAction, importCsvAction, deleteBankAccount } from "@/app/actions/finance";
import { listInstitutions } from "@/lib/integrations/bank";
import { getConfig } from "@/lib/config";
import { eur, dateTimeFr } from "@/lib/utils";

export default async function BankPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const accounts = await db.bankAccount.findMany({ include: { _count: { select: { transactions: true } } } });
  const gc = await getConfig("GOCARDLESS_SECRET_ID");
  let banks: { id: string; name: string }[] = [];
  let bankErr = "";
  if (gc) { try { banks = await listInstitutions("FR"); } catch (e) { bankErr = (e as Error).message; } }
  return (
    <>
      <PageHeader title="Banque" subtitle="Connexion bancaire sécurisée (GoCardless Bank Account Data, DSP2) — synchronisation quotidienne automatique.">
        {accounts.some((a) => a.provider === "GOCARDLESS") && <form action={syncBankAction}><Submit className="btn-ghost" pendingText="Synchro…">↻ Synchroniser</Submit></form>}
      </PageHeader>
      {sp.ok && <Notice tone="green">{sp.ok} élément(s) importé(s) ✔</Notice>}
      {sp.error && <Notice tone="red">{sp.error}</Notice>}
      {bankErr && <Notice tone="red">GoCardless : {bankErr}</Notice>}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Comptes connectés" className="lg:col-span-2">
          {accounts.length ? <table className="table"><thead><tr><th>Compte</th><th>Source</th><th>Solde</th><th>Opérations</th><th>Synchro</th><th></th></tr></thead><tbody>
            {accounts.map((a) => <tr key={a.id}><td className="font-medium">{a.name}<div className="text-xs text-zinc-400">{a.iban}</div></td><td><Badge>{a.provider}</Badge></td><td className="font-semibold">{a.balance != null ? eur(a.balance, 2) : "—"}</td><td>{a._count.transactions}</td><td className="text-xs">{dateTimeFr(a.lastSyncAt)}{a.syncError && <div className="text-red-600">{a.syncError}</div>}</td><td><form action={deleteBankAccount.bind(null, a.id)}><Submit className="btn-danger" confirm="Retirer ce compte ? (les transactions sont conservées)">✕</Submit></form></td></tr>)}
          </tbody></table> : <Empty>Aucun compte</Empty>}
        </Card>
        <div className="space-y-4">
          <Card title="Connecter une banque">
            {gc ? (
              <form action={connectBank} className="space-y-2">
                <select name="institutionId" required className="input">{banks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
                <Submit pendingText="Redirection…">Connecter (redirection vers ta banque)</Submit>
                <p className="text-xs text-zinc-500">Accès en lecture seule, valable 90 jours puis à renouveler (règle DSP2).</p>
              </form>
            ) : <p className="text-sm text-zinc-500">Ajoute tes identifiants GoCardless Bank Account Data (gratuit) dans Réglages → Intégrations.</p>}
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
