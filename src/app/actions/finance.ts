"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, requireSection } from "@/lib/auth";
import { categorizeTransactions, runAgent } from "@/lib/agents";
import { importCsv } from "@/lib/integrations/bank";
import { s, so, n, d, msg } from "./_h";

export async function setCategory(fd: FormData) {
  await requireSection("finance");
  const t = await db.transaction.update({ where: { id: s(fd, "id") }, data: { category: so(fd, "category"), categorizedBy: "MANUAL", note: fd.has("note") ? so(fd, "note") : undefined } });
  if (fd.get("rule") && t.category) {
    const word = (t.counterparty || t.label).split(/\s+/).slice(0, 3).join(" ");
    await db.categoryRule.create({ data: { contains: word, category: t.category } });
    const all = await db.transaction.findMany({ where: { category: null } });
    for (const x of all) if (`${x.label} ${x.counterparty || ""}`.toLowerCase().includes(word.toLowerCase())) await db.transaction.update({ where: { id: x.id }, data: { category: t.category, categorizedBy: "RULE" } });
  }
  revalidatePath("/finance/transactions");
}

export async function addRule(fd: FormData) {
  await requireSection("finance");
  await db.categoryRule.create({ data: { contains: s(fd, "contains"), category: s(fd, "category") } });
  revalidatePath("/finance/transactions");
}
export async function deleteRule(id: string) {
  await requireSection("finance");
  await db.categoryRule.delete({ where: { id } });
  revalidatePath("/finance/transactions");
}

export async function addTransaction(fd: FormData) {
  await requireSection("finance");
  const sign = s(fd, "type") === "in" ? 1 : -1;
  await db.transaction.create({ data: { date: d(fd, "date") || new Date(), amount: sign * Math.abs(n(fd, "amount")), label: s(fd, "label"), category: so(fd, "category"), categorizedBy: "MANUAL" } });
  revalidatePath("/finance/transactions");
}
export async function deleteTransaction(id: string) {
  await requireSection("finance"); await requireUser(["ADMIN"]);
  await db.transaction.delete({ where: { id } });
  revalidatePath("/finance/transactions");
}

export async function runCategorize() {
  await requireSection("finance");
  try { await runAgent("categorisation-compta", async () => `${await categorizeTransactions()} opérations`); }
  catch (e) { redirect(`/finance/transactions?error=${encodeURIComponent(msg(e))}`); }
  revalidatePath("/finance/transactions");
}


export async function importCsvAction(fd: FormData) {
  await requireSection("finance");
  const file = fd.get("file") as File | null;
  if (!file || !file.size) redirect("/finance/banque?error=Fichier+manquant");
  let count = 0;
  try { count = await importCsv(await file.text(), s(fd, "account") || "Import CSV"); }
  catch (e) { redirect(`/finance/banque?error=${encodeURIComponent(msg(e))}`); }
  redirect(`/finance/banque?ok=${count}`);
}

export async function deleteBankAccount(id: string) {
  await requireSection("finance"); await requireUser(["ADMIN"]);
  await db.bankAccount.delete({ where: { id } });
  revalidatePath("/finance/banque");
}

export async function syncMercuryAction() {
  await requireSection("finance");
  let n = 0;
  try {
    const { syncMercury } = await import("@/lib/integrations/mercury");
    await runAgent("synchro-mercury", async () => { n = await syncMercury(); return `Mercury : ${n} opérations`; });
  } catch (e) { redirect(`/finance/banque?error=${encodeURIComponent((e as Error).message)}`); }
  revalidatePath("/finance");
  redirect(`/finance/banque?ok=${n}`);
}

export async function syncAirwallexAction() {
  await requireSection("finance");
  let n = 0;
  try {
    const { syncAirwallex } = await import("@/lib/integrations/airwallex");
    await runAgent("synchro-airwallex", async () => { n = await syncAirwallex(); return `Airwallex : ${n} opérations`; });
  } catch (e) { redirect(`/finance/banque?error=${encodeURIComponent((e as Error).message)}`); }
  revalidatePath("/finance");
  redirect(`/finance/banque?ok=${n}`);
}

export async function askComptable(history: { role: "user" | "assistant"; content: string }[]) {
  await requireSection("finance");
  try {
    const { comptableChat } = await import("@/lib/comptable");
    return { ok: true as const, text: await comptableChat(history.slice(-16)) };
  } catch (e) { const { aiError } = await import("@/lib/ai"); return { ok: false as const, error: aiError(e) }; }
}

export async function sendWeeklyReportAction() {
  await requireSection("finance");
  let m = "";
  try { const { sendWeeklyReport } = await import("@/lib/comptable"); m = await runAgent("compte-rendu-banque", () => sendWeeklyReport(true)); }
  catch (e) { redirect(`/finance/banque?error=${encodeURIComponent(msg(e))}`); }
  redirect(`/finance/banque?notice=${encodeURIComponent(m)}`);
}

/** Relance la catégorisation par l'IA (les catégories choisies à la main sont conservées). */
export async function recategorizeAction() {
  await requireSection("finance");
  await db.transaction.updateMany({ where: { categorizedBy: "AI" }, data: { category: null, categorizedBy: null } });
  let n = 0;
  try { n = await runAgent("categorisation-compta", () => categorizeTransactions()); }
  catch (e) { redirect(`/finance/banque?error=${encodeURIComponent(msg(e))}`); }
  revalidatePath("/finance");
  redirect(`/finance/banque?notice=${encodeURIComponent(`${n} opérations recatégorisées`)}`);
}
