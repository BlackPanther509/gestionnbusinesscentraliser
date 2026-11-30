import { db } from "../db";
import { requireConfig, getConfig, setConfig, appUrl } from "../config";
import { categorizeTransactions } from "../agents";

const GC = "https://bankaccountdata.gocardless.com/api/v2";

async function token() {
  const cached = await getConfig("GC_ACCESS");
  const exp = Number((await getConfig("GC_ACCESS_EXP")) || 0);
  if (cached && exp > Date.now() + 60_000) return cached;
  const r = await fetch(`${GC}/token/new/`, {
    method: "POST", headers: { "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ secret_id: await requireConfig("GOCARDLESS_SECRET_ID"), secret_key: await requireConfig("GOCARDLESS_SECRET_KEY") }),
  });
  if (!r.ok) throw new Error(`GoCardless ${r.status}: ${await r.text()}`);
  const t = await r.json();
  await setConfig("GC_ACCESS", t.access);
  await setConfig("GC_ACCESS_EXP", String(Date.now() + t.access_expires * 1000));
  return t.access as string;
}

async function gc(path: string, init: RequestInit = {}) {
  const r = await fetch(GC + path, { ...init, headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json", accept: "application/json" } });
  if (!r.ok) throw new Error(`GoCardless ${r.status}: ${await r.text()}`);
  return r.json();
}

export async function listInstitutions(country = "FR") {
  return gc(`/institutions/?country=${country}`) as Promise<{ id: string; name: string; logo: string }[]>;
}

export async function createRequisition(institutionId: string) {
  const reference = crypto.randomUUID();
  const r = await gc("/requisitions/", {
    method: "POST",
    body: JSON.stringify({ redirect: `${appUrl()}/api/bank/callback?ref=${reference}`, institution_id: institutionId, reference, user_language: "FR" }),
  });
  await setConfig(`GC_REQ_${reference}`, r.id);
  return r.link as string;
}

export async function completeRequisition(reference: string) {
  const reqId = await requireConfig(`GC_REQ_${reference}`);
  const req = await gc(`/requisitions/${reqId}/`);
  for (const accId of req.accounts as string[]) {
    const d = await gc(`/accounts/${accId}/details/`).catch(() => ({ account: {} }));
    await db.bankAccount.upsert({
      where: { externalId: accId },
      create: { externalId: accId, requisitionId: reqId, name: d.account?.name || d.account?.ownerName || "Compte bancaire", iban: d.account?.iban, currency: d.account?.currency || "EUR" },
      update: { requisitionId: reqId },
    });
  }
  await syncBank();
  return req.accounts.length as number;
}

export async function syncBank() {
  const accounts = await db.bankAccount.findMany({ where: { provider: "GOCARDLESS", externalId: { not: null } } });
  let n = 0;
  for (const a of accounts) {
    try {
      const bal = await gc(`/accounts/${a.externalId}/balances/`);
      const b = bal.balances?.find((x: { balanceType: string }) => ["interimAvailable", "closingBooked", "expected"].includes(x.balanceType)) || bal.balances?.[0];
      const from = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
      const tx = await gc(`/accounts/${a.externalId}/transactions/?date_from=${from}`);
      for (const t of tx.transactions?.booked || []) {
        const externalId = t.transactionId || t.internalTransactionId || `${a.id}-${t.bookingDate}-${t.transactionAmount.amount}-${(t.remittanceInformationUnstructured || "").slice(0, 30)}`;
        await db.transaction.upsert({
          where: { externalId },
          create: {
            externalId, accountId: a.id, date: new Date(t.bookingDate || t.valueDate), amount: Number(t.transactionAmount.amount),
            label: t.remittanceInformationUnstructured || (t.remittanceInformationUnstructuredArray || []).join(" ") || t.additionalInformation || "Opération",
            counterparty: t.creditorName || t.debtorName || null,
          },
          update: {},
        });
        n++;
      }
      await db.bankAccount.update({ where: { id: a.id }, data: { balance: b ? Number(b.balanceAmount.amount) : a.balance, lastSyncAt: new Date(), syncError: null } });
    } catch (e) {
      await db.bankAccount.update({ where: { id: a.id }, data: { syncError: (e as Error).message } });
    }
  }
  await categorizeTransactions().catch(() => 0);
  return n;
}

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
