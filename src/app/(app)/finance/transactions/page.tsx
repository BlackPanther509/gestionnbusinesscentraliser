import { db } from "@/lib/db";
import { PageHeader, Card, Badge, Empty, Notice } from "@/components/ui";
import { Submit, AutoForm } from "@/components/forms";
import { setCategory, addRule, deleteRule, runCategorize, addTransaction, deleteTransaction } from "@/app/actions/finance";
import { eur, dateFr, EXPENSE_CATEGORIES, cn } from "@/lib/utils";
import type { Prisma } from "@prisma/client";

export default async function TxPage({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string; month?: string; error?: string }> }) {
  const sp = await searchParams;
  const where: Prisma.TransactionWhereInput = {
    ...(sp.q ? { OR: [{ label: { contains: sp.q, mode: "insensitive" } }, { counterparty: { contains: sp.q, mode: "insensitive" } }] } : {}),
    ...(sp.cat === "none" ? { category: null } : sp.cat ? { category: sp.cat } : {}),
    ...(sp.month ? { date: { gte: new Date(sp.month + "-01"), lt: new Date(new Date(sp.month + "-01").setMonth(new Date(sp.month + "-01").getMonth() + 1)) } } : {}),
  };
  const [txs, rules, uncategorized] = await Promise.all([
    db.transaction.findMany({ where, include: { account: true }, orderBy: { date: "desc" }, take: 500 }),
    db.categoryRule.findMany(), db.transaction.count({ where: { category: null } }),
  ]);
  return (
    <>
      <PageHeader title="Transactions" subtitle="Catégorisées automatiquement : règles, puis IA (Claude) pour le reste. Corrige une catégorie → crée une règle en 1 clic.">
        <form action={runCategorize}><Submit pendingText="Catégorisation…">🧠 Catégoriser ({uncategorized} en attente)</Submit></form>
      </PageHeader>
      {sp.error && <Notice tone="red">{sp.error}</Notice>}
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q} placeholder="Rechercher…" className="input !w-56" />
        <select name="cat" defaultValue={sp.cat} className="input !w-56"><option value="">Toutes catégories</option><option value="none">Non catégorisées</option>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <input name="month" type="month" defaultValue={sp.month} className="input !w-44" />
        <button className="btn-ghost">Filtrer</button>
      </form>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
        <Card className="lg:col-span-3">
          {txs.length ? <div className="overflow-x-auto"><table className="table"><thead><tr><th>Date</th><th>Libellé</th><th className="text-right">Montant</th><th>Catégorie</th><th></th></tr></thead><tbody>
            {txs.map((t) => (
              <tr key={t.id}>
                <td className="whitespace-nowrap text-zinc-500">{dateFr(t.date)}</td>
                <td className="max-w-md"><div className="truncate">{t.label}</div><div className="text-xs text-zinc-400">{t.counterparty} · {t.account?.name || "manuel"}</div></td>
                <td className={cn("text-right font-medium tabular-nums", t.amount > 0 ? "text-emerald-600" : "")}>{eur(t.amount, 2)}</td>
                <td><AutoForm action={setCategory} className="flex items-center gap-1"><input type="hidden" name="id" value={t.id} />
                  <select name="category" defaultValue={t.category || ""} className={cn("input !py-1 !text-xs !w-48", !t.category && "!border-amber-300")}><option value="">— à catégoriser</option>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
                  {t.categorizedBy && <Badge tone={t.categorizedBy === "AI" ? "purple" : t.categorizedBy === "RULE" ? "blue" : "gray"}>{t.categorizedBy}</Badge>}
                </AutoForm></td>
                <td className="whitespace-nowrap"><form action={setCategory} className="inline"><input type="hidden" name="id" value={t.id} /><input type="hidden" name="category" value={t.category || ""} /><input type="hidden" name="rule" value="1" />{t.category && <button className="btn-ghost btn-sm" title="Toujours classer ce fournisseur ainsi">+ règle</button>}</form>
                  <form action={deleteTransaction.bind(null, t.id)} className="inline"><Submit className="btn-danger" confirm="Supprimer ?">✕</Submit></form></td>
              </tr>
            ))}
          </tbody></table></div> : <Empty>Aucune transaction. Connecte ta banque ou importe un CSV (Finance → Banque).</Empty>}
        </Card>
        <div className="space-y-4">
          <Card title="Ajouter une opération">
            <form action={addTransaction} className="space-y-2">
              <select name="type" className="input"><option value="out">Dépense</option><option value="in">Entrée</option></select>
              <input name="amount" type="number" step="0.01" placeholder="Montant" required className="input" />
              <input name="date" type="date" className="input" />
              <input name="label" placeholder="Libellé" required className="input" />
              <select name="category" className="input"><option value="">Catégorie</option>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
              <Submit>Ajouter</Submit>
            </form>
          </Card>
          <Card title="Règles de catégorisation">
            <ul className="mb-3 space-y-1 text-xs">{rules.map((r) => <li key={r.id} className="flex justify-between gap-2"><span>« {r.contains} » → <b>{r.category}</b></span><form action={deleteRule.bind(null, r.id)}><button className="text-zinc-300 hover:text-red-500">✕</button></form></li>)}</ul>
            <form action={addRule} className="space-y-2"><input name="contains" placeholder="Si le libellé contient…" required className="input" /><select name="category" className="input">{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select><Submit className="btn-ghost">+ Règle</Submit></form>
          </Card>
        </div>
      </div>
    </>
  );
}
