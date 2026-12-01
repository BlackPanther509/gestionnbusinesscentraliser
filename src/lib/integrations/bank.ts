import { db } from "../db";
import { categorizeTransactions } from "../agents";

/** Import CSV générique : colonnes date ; libellé ; montant (séparateur ; ou ,). */
export async function importCsv(csv: string, accountName = "Import CSV") {
  const acc = (await db.bankAccount.findFirst({ where: { provider: "CSV", name: accountName } })) ||
    (await db.bankAccount.create({ data: { provider: "CSV", name: accountName } }));
  const lines = csv.split(/\r?\n/).filter((l) => l.trim());
  const sep = (lines[0].match(/;/g) || []).length >= (lines[0].match(/,/g) || []).length ? ";" : ",";
  const header = lines[0].toLowerCase().split(sep).map((h) => h.replace(/"/g, "").trim());
  const idx = (names: string[]) => header.findIndex((h) => names.some((n) => h.includes(n)));
  let di = idx(["date"]), li = idx(["libell", "label", "description", "intitul"]), ai = idx(["montant", "amount"]);
  const ci = idx(["crédit", "credit"]), dbi = idx(["débit", "debit"]);
  const hasHeader = di >= 0;
  if (!hasHeader) { di = 0; li = 1; ai = 2; }
  let n = 0;
  for (const line of lines.slice(hasHeader ? 1 : 0)) {
    const cols = line.split(sep).map((c) => c.replace(/^"|"$/g, "").trim());
    const parseNum = (s?: string) => Number((s || "0").replace(/\s/g, "").replace(",", ".")) || 0;
    const amount = ai >= 0 ? parseNum(cols[ai]) : parseNum(cols[ci]) - Math.abs(parseNum(cols[dbi]));
    const raw = cols[di];
    const m = raw?.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    const date = m ? new Date(`${m[3]}-${m[2]}-${m[1]}`) : new Date(raw);
    if (isNaN(date.getTime()) || !amount) continue;
    const label = cols[li] || "Opération";
    const externalId = `csv-${date.toISOString().slice(0, 10)}-${amount}-${label.slice(0, 40)}`;
    await db.transaction.upsert({ where: { externalId }, create: { externalId, accountId: acc.id, date, amount, label }, update: {} });
    n++;
  }
  await categorizeTransactions().catch(() => 0);
  return n;
}
