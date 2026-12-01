import { db } from "../db";
import { requireConfig } from "../config";
import { categorizeTransactions } from "../agents";

const API = "https://api.airwallex.com/api/v1";
let cached: { token: string; until: number } | null = null;

async function token() {
  if (cached && cached.until > Date.now() + 60_000) return cached.token;
  const r = await fetch(`${API}/authentication/login`, {
    method: "POST",
    headers: { "x-client-id": (await requireConfig("AIRWALLEX_CLIENT_ID")).trim(), "x-api-key": (await requireConfig("AIRWALLEX_API_KEY")).trim(), "content-type": "application/json" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!r.ok) throw new Error(`Airwallex refuse la connexion (${r.status}) : vérifie le Client ID et la clé API (Airwallex → Paramètres → Développeur → Clés API).`);
  const j = (await r.json()) as { token: string; expires_at?: string };
  cached = { token: j.token, until: j.expires_at ? new Date(j.expires_at).getTime() : Date.now() + 25 * 60_000 };
  return j.token;
}

async function awx<T>(path: string): Promise<T> {
  const r = await fetch(API + path, { headers: { Authorization: `Bearer ${await token()}`, accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
  if (r.status === 401 || r.status === 403) throw new Error("Clé Airwallex sans accès aux soldes : donne-lui la permission de lecture « Balances » (ou utilise une clé d'administration).");
  if (!r.ok) throw new Error(`Airwallex ${r.status} : ${(await r.text()).slice(0, 200)}`);
  return r.json() as Promise<T>;
}

type Bal = { currency: string; available_amount?: number; total_amount?: number; pending_amount?: number };
type Hist = { id: string; amount: number; currency: string; description?: string; posted_at: string; source_type?: string; transaction_type?: string; fee?: number };

// Une dépense carte apparaît 3 fois : réservation (−), libération (+), puis débit réel (capture).
// Seuls les vrais mouvements sont gardés, sinon les dépenses seraient comptées en double.
const SKIP = new Set(["ISSUING_AUTHORISATION_HOLD", "ISSUING_AUTHORISATION_RELEASE"]);

export async function airwallexBalances() {
  return awx<Bal[]>("/balances/current");
}

/** Soldes par devise + mouvements (12 mois au premier passage, puis 30 jours), par fenêtres de 7 jours. */
export async function syncAirwallex() {
  const balances = await airwallexBalances();
  const accounts = new Map<string, string>();
  for (const b of balances) {
    if (!b.total_amount && !b.available_amount) {
      const exists = await db.bankAccount.findUnique({ where: { externalId: `airwallex:${b.currency}` } });
      if (!exists) continue; // devises jamais utilisées : ignorées
    }
    const acc = await db.bankAccount.upsert({
      where: { externalId: `airwallex:${b.currency}` },
      create: { provider: "AIRWALLEX", externalId: `airwallex:${b.currency}`, name: `Airwallex · ${b.currency}`, currency: b.currency, balance: b.total_amount ?? b.available_amount ?? 0, lastSyncAt: new Date() },
      update: { balance: b.total_amount ?? b.available_amount ?? 0, lastSyncAt: new Date(), syncError: null },
    });
    accounts.set(b.currency, acc.id);
  }
  const first = !(await db.transaction.count({ where: { externalId: { startsWith: "airwallex:" } } }));
  const days = first ? 365 : 30;
  let n = 0;
  const end = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z"); end.setUTCDate(end.getUTCDate() + 1);
  for (let to = end; to.getTime() > end.getTime() - days * 864e5; to = new Date(to.getTime() - 7 * 864e5)) {
    const from = new Date(to.getTime() - 7 * 864e5);
    let page: string | null = null;
    for (let i = 0; i < 30; i++) {
      const q: URLSearchParams = new URLSearchParams({ from_post_at: from.toISOString(), to_post_at: to.toISOString(), page_size: "1000", ...(page ? { page } : {}) });
      const r: { items?: Hist[]; has_more?: boolean; page_after?: string | null } = await awx(`/balances/history?${q}`);
      for (const h of r.items || []) {
        if (SKIP.has(h.transaction_type || "")) continue;
        let accountId = accounts.get(h.currency);
        if (!accountId) {
          const acc = await db.bankAccount.upsert({ where: { externalId: `airwallex:${h.currency}` }, create: { provider: "AIRWALLEX", externalId: `airwallex:${h.currency}`, name: `Airwallex · ${h.currency}`, currency: h.currency }, update: {} });
          accountId = acc.id; accounts.set(h.currency, acc.id);
        }
        const amount = Number(h.amount) - Number(h.fee || 0);
        await db.transaction.upsert({
          where: { externalId: `airwallex:${h.id}` },
          create: { externalId: `airwallex:${h.id}`, accountId, date: new Date(h.posted_at), amount, label: h.description || h.transaction_type || "Opération", counterparty: null, note: h.transaction_type || null },
          update: { amount },
        });
        n++;
      }
      if (!r.has_more || !r.page_after) break;
      page = r.page_after;
    }
  }
  await categorizeTransactions().catch(() => 0);
  return n;
}
