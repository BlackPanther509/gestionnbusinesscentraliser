import { db } from "../db";
import { requireConfig } from "../config";
import { categorizeTransactions } from "../agents";

const API = "https://api.mercury.com/api/v1";

async function mercury<T>(path: string): Promise<T> {
  const token = (await requireConfig("MERCURY_API_TOKEN")).trim();
  const r = await fetch(API + path, { headers: { Authorization: `Bearer ${token}`, accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
  if (r.status === 401 || r.status === 403) throw new Error("Jeton Mercury refusé : crée un jeton « Read Only » dans Mercury → Settings → API Tokens et colle-le en entier (il commence par secret-token:).");
  if (!r.ok) throw new Error(`Mercury ${r.status} : ${(await r.text()).slice(0, 200)}`);
  return r.json() as Promise<T>;
}

type MAccount = { id: string; name?: string; nickname?: string | null; status?: string; kind?: string; accountNumber?: string; availableBalance?: number; currentBalance?: number };
type MTx = { id: string; amount: number; status: string; postedAt?: string | null; createdAt: string; counterpartyName?: string | null; bankDescription?: string | null; note?: string | null; externalMemo?: string | null; kind?: string };

/** Comptes Mercury (chèque, épargne, trésorerie) avec leur solde. */
export async function mercuryAccounts() {
  const r = await mercury<{ accounts: MAccount[] }>("/accounts");
  return (r.accounts || []).filter((a) => a.status !== "deleted" && a.status !== "archived");
}

/** Importe les comptes Mercury et leurs opérations (12 mois au premier passage, puis 30 jours). */
export async function syncMercury() {
  const accounts = await mercuryAccounts();
  let n = 0;
  for (const a of accounts) {
    const name = `Mercury · ${a.nickname || a.name || a.kind || "Compte"}${a.accountNumber ? ` ••${a.accountNumber.slice(-4)}` : ""}`;
    const acc = await db.bankAccount.upsert({
      where: { externalId: `mercury:${a.id}` },
      create: { provider: "MERCURY", externalId: `mercury:${a.id}`, name, currency: "USD", balance: a.currentBalance ?? a.availableBalance ?? null, lastSyncAt: new Date() },
      update: { name, balance: a.currentBalance ?? a.availableBalance ?? null, lastSyncAt: new Date(), syncError: null },
    });
    try {
      const first = !(await db.transaction.count({ where: { accountId: acc.id } }));
      const start = new Date(Date.now() - (first ? 365 : 30) * 864e5).toISOString().slice(0, 10);
      let offset = 0;
      for (let page = 0; page < 20; page++) {
        const r = await mercury<{ transactions: MTx[]; total?: number }>(`/account/${a.id}/transactions?limit=500&offset=${offset}&start=${start}`);
        const list = r.transactions || [];
        for (const t of list) {
          if (["cancelled", "failed", "reversed", "blocked"].includes(t.status)) {
            await db.transaction.deleteMany({ where: { externalId: `mercury:${t.id}` } });
            continue;
          }
          const label = [t.bankDescription, t.note || t.externalMemo].filter(Boolean).join(" · ") || t.counterpartyName || "Opération";
          await db.transaction.upsert({
            where: { externalId: `mercury:${t.id}` },
            create: { externalId: `mercury:${t.id}`, accountId: acc.id, date: new Date(t.postedAt || t.createdAt), amount: Number(t.amount), label, counterparty: t.counterpartyName || null, note: t.status === "pending" ? "en attente" : null },
            update: { amount: Number(t.amount), date: new Date(t.postedAt || t.createdAt), note: t.status === "pending" ? "en attente" : null },
          });
          n++;
        }
        if (list.length < 500) break;
        offset += 500;
      }
    } catch (e) {
      await db.bankAccount.update({ where: { id: acc.id }, data: { syncError: (e as Error).message.slice(0, 300) } });
      throw e;
    }
  }
  await categorizeTransactions().catch(() => 0);
  return n;
}
