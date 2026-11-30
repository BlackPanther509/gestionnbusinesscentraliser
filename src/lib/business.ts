import { db } from "./db";
import { appUrl } from "./config";
import { sendEmail, emailLayout } from "./email";
import { eur, dateFr } from "./utils";
import type { Client, Prisma } from "@prisma/client";

/** Calcule et enregistre les commissions setter/closer d'un paiement rattaché à un deal. */
export async function computeCommissions(paymentId: string) {
  const p = await db.payment.findUnique({
    where: { id: paymentId },
    include: { deal: { include: { setter: true, closer: true } } },
  });
  if (!p?.deal || p.status !== "succeeded" || p.amount <= 0) return;
  const parts: { user: { id: string } | null; role: "SETTER" | "CLOSER"; rate: number }[] = [
    { user: p.deal.setter, role: "SETTER", rate: p.deal.setter?.setterRate ?? 0 },
    { user: p.deal.closer, role: "CLOSER", rate: p.deal.closer?.closerRate ?? 0 },
  ];
  for (const part of parts) {
    if (!part.user || !part.rate) continue;
    await db.commission.upsert({
      where: { paymentId_userId_role: { paymentId: p.id, userId: part.user.id, role: part.role } },
      create: { paymentId: p.id, userId: part.user.id, role: part.role, rate: part.rate, amount: Math.round(p.amount * part.rate) / 100 },
      update: { rate: part.rate, amount: Math.round(p.amount * part.rate) / 100 },
    });
  }
}

/** Rattache un paiement entrant (Stripe, banque…) au bon client/deal via l'email. */
export async function attachPayment(paymentId: string) {
  const p = await db.payment.findUnique({ where: { id: paymentId } });
  if (!p || p.dealId) return;
  if (p.email) {
    const email = p.email.toLowerCase();
    const client = await db.client.findFirst({ where: { email: { equals: email, mode: "insensitive" } }, include: { deal: true } });
    if (client) {
      await db.payment.update({ where: { id: p.id }, data: { clientId: client.id, dealId: client.deal?.id ?? null } });
    } else {
      const lead = await db.lead.findFirst({ where: { email: { equals: email, mode: "insensitive" } }, include: { deals: { orderBy: { signedAt: "desc" }, take: 1 } } });
      if (lead?.deals[0]) await db.payment.update({ where: { id: p.id }, data: { dealId: lead.deals[0].id, clientId: lead.deals[0].clientId } });
    }
  }
  await computeCommissions(p.id);
}

export function renderContract(template: string, vars: Record<string, string>) {
  const base = template?.trim() || DEFAULT_CONTRACT;
  return base.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => vars[k] ?? "");
}

export const DEFAULT_CONTRACT = `CONTRAT D'ACCOMPAGNEMENT

Entre : {{company_name}} (le Prestataire)
Et : {{client_name}} — {{client_email}} (le Client)

1. Objet
Le Prestataire fournit au Client l'accompagnement « {{offer_name}} » d'une durée de {{duration_days}} jours, à compter du {{start_date}}, incluant {{hours}} heures de suivi.

2. Prix et paiement
Le prix total est de {{amount}} TTC, payable en {{installments}} fois.

3. Engagements
Le Prestataire s'engage à mettre en œuvre tous les moyens nécessaires à l'atteinte des objectifs définis lors de l'onboarding. Le Client s'engage à participer activement aux séances et à fournir les informations nécessaires.

4. Confidentialité
Les parties s'engagent à garder confidentielles les informations échangées.

5. Résiliation
Toute résiliation anticipée devra être notifiée par écrit. Les sommes engagées restent dues sauf faute du Prestataire.

Fait le {{today}}. Signature électronique horodatée.`;

/** Validation d'une vente → Deal + Client + contrat + email de bienvenue + espace client. */
export async function validateSale(input: {
  appointmentId?: string; leadId: string; offerId?: string | null; amount: number; installments: number;
  closerId?: string | null; setterId?: string | null; ownerId?: string | null; sendEmails?: boolean;
}) {
  const lead = await db.lead.findUniqueOrThrow({ where: { id: input.leadId }, include: { client: true } });
  const offer = input.offerId ? await db.offer.findUnique({ where: { id: input.offerId } }) : null;
  const companyName = (await db.setting.findUnique({ where: { key: "COMPANY_NAME" } }))?.value || "Notre entreprise";

  const result = await db.$transaction(async (tx) => {
    const start = new Date();
    const end = offer ? new Date(start.getTime() + offer.durationDays * 864e5) : null;
    let client: Client;
    if (lead.client) {
      client = await tx.client.update({ where: { id: lead.client.id }, data: { offerId: offer?.id, status: "ONBOARDING", stage: "Onboarding", startDate: start, endDate: end, hoursIncluded: offer?.hoursIncluded ?? 0 } });
    } else {
      client = await tx.client.create({
        data: {
          name: lead.name, email: lead.email || "", phone: lead.phone, leadId: lead.id, offerId: offer?.id,
          ownerId: input.ownerId || null, startDate: start, endDate: end, hoursIncluded: offer?.hoursIncluded ?? 0,
          milestones: { create: DEFAULT_MILESTONES.map((title, order) => ({ title, order })) },
        },
      });
    }
    const contractBody = renderContract(offer?.contractTemplate || "", {
      company_name: companyName, client_name: client.name, client_email: client.email, offer_name: offer?.name || "Accompagnement",
      duration_days: String(offer?.durationDays ?? ""), start_date: dateFr(start), hours: String(offer?.hoursIncluded ?? 0),
      amount: eur(input.amount), installments: String(input.installments), today: dateFr(start),
    });
    client = await tx.client.update({ where: { id: client.id }, data: { contractBody } });

    const deal = await tx.deal.create({
      data: {
        leadId: lead.id, appointmentId: input.appointmentId || null, offerId: offer?.id, amountContracted: input.amount,
        installments: input.installments, closerId: input.closerId || null, setterId: input.setterId || lead.setterId, clientId: client.id,
      },
    });
    await tx.lead.update({ where: { id: lead.id }, data: { status: "WON" } });
    if (input.appointmentId) await tx.appointment.update({ where: { id: input.appointmentId }, data: { outcome: "WON", status: "SHOWED", qualified: true } });
    // rattache les paiements déjà reçus de cet email
    if (client.email) await tx.payment.updateMany({ where: { email: { equals: client.email, mode: "insensitive" }, dealId: null }, data: { dealId: deal.id, clientId: client.id } });
    return { client, deal };
  });

  const pays = await db.payment.findMany({ where: { dealId: result.deal.id } });
  for (const p of pays) await computeCommissions(p.id);

  let emailResult: { ok: boolean; error?: string } = { ok: false, error: "non envoyé" };
  if (input.sendEmails !== false && result.client.email) emailResult = await sendOnboardingEmail(result.client.id);
  return { ...result, emailResult };
}

export const DEFAULT_MILESTONES = ["Onboarding & signature", "Audit de départ", "Plan d'action validé", "Mise en place", "Optimisation", "Bilan final"];

export async function sendOnboardingEmail(clientId: string) {
  const c = await db.client.findUniqueOrThrow({ where: { id: clientId }, include: { offer: true } });
  const companyName = (await db.setting.findUnique({ where: { key: "COMPANY_NAME" } }))?.value || "";
  const base = appUrl();
  const html = emailLayout(
    `Bienvenue ${c.name.split(" ")[0]} 🎉`,
    `Ravi de démarrer ${c.offer ? `<b>${c.offer.name}</b>` : "notre accompagnement"} avec toi${companyName ? ` chez ${companyName}` : ""}.<br><br>
     <b>Étape 1 :</b> signe ton contrat en ligne : <a href="${base}/contrat/${c.portalToken}">${base}/contrat/${c.portalToken}</a><br>
     <b>Étape 2 :</b> accède à ton espace client pour suivre ton avancement, tes séances, tes documents et nous envoyer tes demandes.`,
    { label: "Accéder à mon espace client", url: `${base}/portail/${c.portalToken}` },
  );
  const r = await sendEmail(c.email, "Bienvenue — ton espace client et ton contrat", html);
  if (r.ok) await db.client.update({ where: { id: c.id }, data: { welcomeSentAt: new Date(), contractSentAt: new Date() } });
  return r;
}

/** Score de santé client 0-100 (avancement vs temps, régularité des échanges, heures, demandes ouvertes). */
export function clientHealth(c: Prisma.ClientGetPayload<{ include: { sessions: true; milestones: true; requests: true; calls: true } }>) {
  const now = Date.now();
  const start = c.startDate.getTime();
  const end = c.endDate?.getTime() ?? start + 90 * 864e5;
  const timeRatio = Math.min(1, Math.max(0, (now - start) / (end - start)));
  const progress = c.milestones.length ? c.milestones.filter((m) => m.done).length / c.milestones.length : 0;
  const hoursUsed = c.sessions.filter((x) => x.date.getTime() <= now).reduce((s, x) => s + x.durationMin, 0) / 60;
  // seuls les échanges déjà passés comptent (une séance planifiée n'est pas encore un échange)
  const past = [start, ...c.sessions.map((s) => s.date.getTime()), ...c.calls.map((x) => x.startedAt.getTime())].filter((t) => t <= now);
  const lastTouch = past.length ? Math.max(...past) : now;
  const daysSilent = Math.max(0, (now - lastTouch) / 864e5);
  const openReq = c.requests.filter((r) => r.status === "OPEN").length;

  let score = 100;
  const issues: string[] = [];
  const lag = timeRatio - progress;
  if (lag > 0.15) { score -= Math.min(35, Math.round(lag * 80)); issues.push(`Avancement en retard (${Math.round(progress * 100)} % fait pour ${Math.round(timeRatio * 100)} % du temps écoulé)`); }
  if (daysSilent > 14) { score -= Math.min(30, Math.round((daysSilent - 14) * 2)); issues.push(`Aucun échange depuis ${Math.round(daysSilent)} jours`); }
  if (c.hoursIncluded > 0 && hoursUsed / c.hoursIncluded > timeRatio + 0.3) { score -= 10; issues.push("Consommation d'heures élevée"); }
  if (openReq > 0) { score -= Math.min(15, openReq * 5); issues.push(`${openReq} demande(s) client en attente`); }
  score = Math.max(0, Math.min(100, score));
  return {
    score, issues, progress, timeRatio, hoursUsed, hoursLeft: Math.max(0, c.hoursIncluded - hoursUsed), daysSilent: Math.round(daysSilent),
    level: score >= 75 ? "good" : score >= 50 ? "warn" : "bad",
  } as const;
}
