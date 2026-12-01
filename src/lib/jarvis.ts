import type Anthropic from "@anthropic-ai/sdk";
import { db } from "./db";
import { anthropic, AI_MODEL } from "./ai";
import { getConfig } from "./config";
import { acquisition } from "./acquisition";
import { clientHealth } from "./business";
import { staleLeadsWhere } from "./alerts";
import { daysAgo, startOfDay, eur, pct, dateFr, LEAD_STATUS_LABEL, PLATFORM_LABEL } from "./utils";

// ───────── État du système ─────────

export const AGENTS: { job: string; label: string; what: string }[] = [
  { job: "alerte-leads-24h", label: "Vigie prospects", what: "Email si un prospect n'est pas contacté depuis 24 h" },
  { job: "relances-prospection", label: "Relances", what: "Passe les leads sans réponse en « à relancer », détecte les no-show" },
  { job: "synchro-ads", label: "Synchro Ads", what: "Dépenses, clics et leads de chaque pub" },
  { job: "synchro-reseaux", label: "Réseaux sociaux", what: "Abonnés et performances des posts" },
  { job: "publication-programmee", label: "Publication", what: "Publie les contenus programmés" },
  { job: "synchro-appels", label: "Analyse appels", what: "Récupère les appels et les analyse" },
  { job: "synchro-mercury", label: "Synchro Mercury", what: "Comptes, soldes et opérations Mercury" },
  { job: "compte-rendu-banque", label: "Comptable IA", what: "Compte rendu bancaire chaque lundi par email" },
  { job: "synchro-airwallex", label: "Synchro Airwallex", what: "Soldes et opérations Airwallex" },
  { job: "categorisation-compta", label: "Comptable IA", what: "Catégorise les dépenses" },
  { job: "veille-concurrentielle", label: "Veille concurrents", what: "Analyse ce que publient tes concurrents" },
  { job: "idees-contenu", label: "Idées de contenu", what: "Propose des contenus à partir de ce qui marche" },
];

const CONNECTORS = [
  { key: "ANTHROPIC_API_KEY", label: "Claude" }, { key: "STRIPE_SECRET_KEY", label: "Stripe" }, { key: "CALENDLY_TOKEN", label: "Calendly" },
  { key: "FATHOM_API_KEY", label: "Fathom" }, { key: "META_ADS_ACCOUNT_ID", label: "Ads Manager" }, { key: "META_ACCESS_TOKEN", label: "Instagram" },
  { key: "YOUTUBE_API_KEY", label: "YouTube" }, { key: "TIKTOK_ACCESS_TOKEN", label: "TikTok" }, { key: "UNIPILE_API_KEY", label: "Messagerie" },
  { key: "MERCURY_API_TOKEN", label: "Mercury" }, { key: "AIRWALLEX_API_KEY", label: "Airwallex" }, { key: "RESEND_API_KEY", label: "Emails" },
];

export async function systemStatus() {
  const [connectors, runs] = await Promise.all([
    Promise.all(CONNECTORS.map(async (c) => ({ ...c, ok: !!(await getConfig(c.key)) }))),
    db.agentRun.findMany({ where: { startedAt: { gte: daysAgo(30) } }, orderBy: { startedAt: "desc" }, take: 400 }),
  ]);
  const agents = AGENTS.map((a) => {
    const mine = runs.filter((r) => r.job === a.job);
    return { ...a, last: mine[0] || null, errors24h: mine.filter((r) => r.status === "ERROR" && r.startedAt > daysAgo(1)).length, runs: mine.length };
  });
  return { connectors, agents };
}

// ───────── Diagnostic : ce qui cloche, calculé en direct ─────────

export type Alert = { level: "red" | "amber" | "green"; area: string; title: string; detail: string; href: string };

export async function diagnostics(): Promise<Alert[]> {
  const now = new Date();
  const d30 = daysAgo(30);
  const [stale, followUps, pastAppts, todayAppts, unassigned, clients, openReq, uncategorized, overdueTasks, acq, failed, deals, leads30] = await Promise.all([
    db.lead.count({ where: staleLeadsWhere(now) }),
    db.lead.count({ where: { status: "FOLLOW_UP" } }),
    db.appointment.count({ where: { startAt: { lt: new Date(now.getTime() - 2 * 36e5) }, status: "SCHEDULED" } }),
    db.appointment.count({ where: { startAt: { gte: startOfDay(), lt: new Date(startOfDay().getTime() + 864e5) } } }),
    db.appointment.count({ where: { startAt: { gte: now }, closerId: null } }),
    db.client.findMany({ where: { status: { in: ["ONBOARDING", "ACTIVE"] } }, include: { sessions: true, milestones: true, requests: true, calls: true } }),
    db.clientRequest.count({ where: { status: "OPEN", createdAt: { lt: new Date(now.getTime() - 48 * 36e5) } } }),
    db.transaction.count({ where: { category: null } }),
    db.task.count({ where: { status: { not: "DONE" }, dueDate: { lt: startOfDay() } } }),
    acquisition(d30),
    // dernière exécution de chaque agent : une erreur corrigée depuis (exécution réussie) ne compte plus
    db.agentRun.findMany({ where: { startedAt: { gte: daysAgo(2) } }, orderBy: { startedAt: "desc" }, distinct: ["job"] }).then((r) => r.filter((x) => x.status === "ERROR")),
    db.deal.findMany({ include: { payments: true } }),
    db.lead.findMany({ where: { createdAt: { gte: d30 } }, select: { contactedAt: true, createdAt: true, appointments: { select: { status: true } } } }),
  ]);
  const out: Alert[] = [];
  const push = (a: Alert) => out.push(a);

  if (stale) push({ level: "red", area: "Prospection", title: `${stale} prospect(s) jamais contacté(s) depuis plus de 24 h`, detail: "Chaque heure d'attente fait chuter le taux de réponse. Contacte-les en priorité.", href: "/prospection/vitesse" });
  const firstDelays = leads30.filter((l) => l.contactedAt).map((l) => (l.contactedAt!.getTime() - l.createdAt.getTime()) / 36e5).sort((a, b) => a - b);
  const median = firstDelays.length ? firstDelays[Math.floor(firstDelays.length / 2)] : null;
  if (median !== null && median > 2) push({ level: "amber", area: "Prospection", title: `Délai médian de premier contact : ${median.toFixed(1)} h`, detail: "L'objectif est de répondre en moins d'une heure aux leads entrants.", href: "/prospection/vitesse" });
  if (followUps) push({ level: "amber", area: "Prospection", title: `${followUps} relance(s) à faire`, detail: "Des prospects attendent une relance.", href: "/prospection/pipeline" });
  if (pastAppts) push({ level: "amber", area: "Sales", title: `${pastAppts} RDV passé(s) sans résultat renseigné`, detail: "Indique s'ils ont été tenus et l'issue, sinon les stats de closing sont faussées.", href: "/sales/rdv" });
  if (unassigned) push({ level: "amber", area: "Sales", title: `${unassigned} RDV à venir sans closer`, detail: "Assigne un closer pour que personne ne rate l'appel.", href: "/sales/rdv" });
  const booked = leads30.filter((l) => l.appointments.length);
  const noShow = booked.filter((l) => l.appointments.some((a) => a.status === "NO_SHOW")).length;
  if (booked.length >= 5 && noShow / booked.length > 0.25) push({ level: "amber", area: "Sales", title: `Taux de no-show élevé : ${pct(noShow, booked.length)} %`, detail: "Ajoute un rappel SMS/WhatsApp la veille et 1 h avant, et une vidéo de préparation.", href: "/sales/rdv" });

  if (acq.spend > 0) {
    if (acq.unit.roas !== null && acq.unit.roas < 1) push({ level: "red", area: "Ads", title: `Pubs non rentables sur 30 j (ROAS ${acq.unit.roas.toFixed(2)}×)`, detail: `${eur(acq.spend)} dépensés pour ${eur(acq.ads.cash)} encaissés. Coupe les créas sans vente et renforce celles qui signent.`, href: "/marketing/ads" });
    const losers = acq.topCreatives.filter((c) => c.spend > Math.max(100, acq.spend * 0.15) && c.won === 0);
    if (losers.length) push({ level: "amber", area: "Ads", title: `${losers.length} créa(s) dépensent sans signer de client`, detail: losers.slice(0, 3).map((c) => `${c.name} (${eur(c.spend)})`).join(", "), href: "/marketing/ads" });
    if (acq.ads.leads === 0) push({ level: "amber", area: "Ads", title: "Dépense pub sans aucun lead rattaché", detail: "Vérifie les paramètres d'URL (utm_content = ID de la pub) pour suivre ce que rapporte chaque créa.", href: "/marketing/ads" });
  }

  const sick = clients.map((c) => ({ c, h: clientHealth(c) })).filter((x) => x.h.score < 60);
  if (sick.length) push({ level: sick.some((x) => x.h.score < 40) ? "red" : "amber", area: "Delivery", title: `${sick.length} client(s) en santé fragile`, detail: sick.slice(0, 3).map((x) => `${x.c.name} (${x.h.score}/100 : ${x.h.issues[0] || "—"})`).join(" · "), href: "/delivery" });
  if (openReq) push({ level: "amber", area: "Delivery", title: `${openReq} demande(s) client sans réponse depuis 48 h`, detail: "Un client qui attend est un client qui doute.", href: "/delivery" });

  const receivable = deals.reduce((s, d) => s + Math.max(0, d.amountContracted - d.payments.filter((p) => p.status === "succeeded").reduce((a, p) => a + p.amount, 0)), 0);
  if (receivable > 0) push({ level: "green", area: "Finance", title: `${eur(receivable)} restent à encaisser sur les ventes signées`, detail: "Vérifie les échéances et relance les impayés.", href: "/sales/paiements" });
  if (uncategorized > 10) push({ level: "amber", area: "Finance", title: `${uncategorized} opérations bancaires non catégorisées`, detail: "Lance le comptable IA pour fiabiliser ta rentabilité.", href: "/finance/transactions" });
  if (overdueTasks) push({ level: "amber", area: "Organisation", title: `${overdueTasks} tâche(s) en retard`, detail: "Replanifie ou délègue.", href: "/perso" });
  for (const f of failed) push({ level: "red", area: "Agents", title: `L'agent « ${AGENTS.find((a) => a.job === f.job)?.label || f.job} » a échoué`, detail: f.message?.slice(0, 160) || "Erreur inconnue", href: "/reglages?tab=agents" });
  if (todayAppts) push({ level: "green", area: "Sales", title: `${todayAppts} RDV aujourd'hui`, detail: "Prépare chaque appel avec la fiche du prospect.", href: "/sales/rdv" });

  const { lastHealth } = await import("./health");
  const health = await lastHealth();
  for (const c of (health?.checks || []).filter((x) => !x.ok && x.key !== "UNIPILE_SYNC")) push({ level: "amber", area: "Connexions", title: `${c.label} : connexion en échec`, detail: c.fix || c.detail, href: "/reglages?tab=integrations" });

  const order = { red: 0, amber: 1, green: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

// ───────── Outils que Claude peut appeler pour lire l'app en direct ─────────

const TOOLS: Anthropic.Beta.BetaTool[] = [
  { name: "diagnostic", description: "Liste des problèmes et alertes détectés en direct dans toute l'entreprise (prospection, sales, ads, delivery, finance, agents).", input_schema: { type: "object", properties: {} } },
  { name: "kpis", description: "Chiffres clés sur une période : leads, RDV, appels tenus, ventes, cash encaissé, dépenses, résultat, coût par lead, CAC, ROAS.", input_schema: { type: "object", properties: { jours: { type: "integer", description: "Nombre de jours (défaut 30)" } } } },
  { name: "acquisition", description: "Rentabilité par canal (leads, RDV, ventes, € encaissés, dépense), meilleures créas pub et contenus qui font signer.", input_schema: { type: "object", properties: { jours: { type: "integer" } } } },
  { name: "pipeline", description: "Nombre de prospects et valeur par étape du pipeline, avec le temps passé dans l'étape.", input_schema: { type: "object", properties: {} } },
  { name: "chercher_leads", description: "Cherche des prospects (nom, email, statut) et renvoie leur parcours, valeur et délais.", input_schema: { type: "object", properties: { recherche: { type: "string" }, statut: { type: "string", enum: Object.keys(LEAD_STATUS_LABEL) }, non_contactes_24h: { type: "boolean" }, limite: { type: "integer" } } } },
  { name: "equipe", description: "Performance par membre de l'équipe (setters et closers) sur une période : leads, contacts, RDV, ventes, cash, délai de premier contact.", input_schema: { type: "object", properties: { jours: { type: "integer" } } } },
  { name: "rendez_vous", description: "RDV à venir et récents avec leur statut, closer et issue.", input_schema: { type: "object", properties: { jours_passes: { type: "integer" }, jours_futurs: { type: "integer" } } } },
  { name: "clients", description: "Clients en cours avec santé (score), avancement, demandes ouvertes et paiements.", input_schema: { type: "object", properties: {} } },
  { name: "finance", description: "Entrées et sorties par catégorie, trésorerie, reste à encaisser.", input_schema: { type: "object", properties: { jours: { type: "integer" } } } },
  { name: "base_de_connaissances", description: "Cherche dans la base de connaissances (process, scripts, offres, closing…).", input_schema: { type: "object", properties: { recherche: { type: "string" } }, required: ["recherche"] } },
  { name: "agents", description: "État des intégrations connectées et des agents automatiques (dernière exécution, erreurs).", input_schema: { type: "object", properties: {} } },
];

type In = Record<string, unknown>;
const int = (v: unknown, d: number) => (typeof v === "number" && v > 0 ? Math.min(365, Math.round(v)) : d);

async function runTool(name: string, input: In): Promise<unknown> {
  switch (name) {
    case "diagnostic": return diagnostics();
    case "agents": return systemStatus();
    case "kpis":
    case "acquisition": {
      const days = int(input.jours, 30);
      const a = await acquisition(daysAgo(days));
      if (name === "acquisition") return { jours: days, depense: a.spend, source_depense: a.spendSource, unitaires: a.unit, par_canal: a.byChannel, top_creas: a.topCreatives.slice(0, 10), campagnes: a.campaigns.slice(0, 10), top_contenus: a.topContent.slice(0, 10) };
      const tx = await db.transaction.findMany({ where: { date: { gte: daysAgo(days) }, amount: { lt: 0 }, NOT: { category: "Transfert interne" } }, select: { amount: true } });
      const spent = tx.reduce((s, t) => s - t.amount, 0);
      return { jours: days, leads: a.all.leads, rdv: a.all.booked, appels_tenus: a.all.showed, ventes: a.all.won, contracte: a.all.contracted, encaisse: a.all.cash, depenses_bancaires: spent, resultat: a.all.cash - spent, pub: { depense: a.spend, leads: a.ads.leads, ...a.unit } };
    }
    case "pipeline": {
      const leads = await db.lead.findMany({ where: { status: { notIn: ["LOST", "NO_FIT"] } }, select: { status: true, stageChangedAt: true, deals: { select: { amountContracted: true, payments: { where: { status: "succeeded" }, select: { amount: true } } } } } });
      const m = new Map<string, { etape: string; nombre: number; jours_moyens_dans_etape: number; contracte: number; encaisse: number }>();
      for (const l of leads) {
        const k = LEAD_STATUS_LABEL[l.status] || l.status;
        const r = m.get(k) || { etape: k, nombre: 0, jours_moyens_dans_etape: 0, contracte: 0, encaisse: 0 };
        r.nombre++; r.jours_moyens_dans_etape += (Date.now() - l.stageChangedAt.getTime()) / 864e5;
        r.contracte += l.deals.reduce((s, d) => s + d.amountContracted, 0); r.encaisse += l.deals.flatMap((d) => d.payments).reduce((s, p) => s + p.amount, 0);
        m.set(k, r);
      }
      return [...m.values()].map((r) => ({ ...r, jours_moyens_dans_etape: Math.round((r.jours_moyens_dans_etape / r.nombre) * 10) / 10 }));
    }
    case "chercher_leads": {
      const q = typeof input.recherche === "string" ? input.recherche : "";
      const leads = await db.lead.findMany({
        where: {
          ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { handle: { contains: q, mode: "insensitive" } }] } : {}),
          ...(typeof input.statut === "string" ? { status: input.statut as never } : {}),
          ...(input.non_contactes_24h ? staleLeadsWhere() : {}),
        },
        orderBy: { createdAt: "desc" }, take: int(input.limite, 20),
        include: { setter: { select: { name: true } }, appointments: { select: { startAt: true, status: true, outcome: true } }, deals: { select: { amountContracted: true, payments: { where: { status: "succeeded" }, select: { amount: true } } } } },
      });
      return leads.map((l) => ({
        id: l.id, nom: l.name, statut: LEAD_STATUS_LABEL[l.status], canal: PLATFORM_LABEL[l.channel], emplacement: l.medium, pub: l.adName, campagne: l.campaignName, setter: l.setter?.name,
        cree_le: l.createdAt, contacte_le: l.contactedAt, heures_avant_contact: l.contactedAt ? Math.round((l.contactedAt.getTime() - l.createdAt.getTime()) / 36e5 * 10) / 10 : null,
        jours_dans_etape: Math.round((Date.now() - l.stageChangedAt.getTime()) / 864e5 * 10) / 10, rdv: l.appointments, contracte: l.deals.reduce((s, d) => s + d.amountContracted, 0),
        encaisse: l.deals.flatMap((d) => d.payments).reduce((s, p) => s + p.amount, 0), notes: l.notes?.slice(0, 300), raison_perte: l.lostReason, lien: `/prospection/leads/${l.id}`,
      }));
    }
    case "equipe": {
      const from = daysAgo(int(input.jours, 30));
      const users = await db.user.findMany({ where: { active: true }, select: { id: true, name: true, role: true } });
      const [leads, appts, deals] = await Promise.all([
        db.lead.findMany({ where: { createdAt: { gte: from } }, select: { setterId: true, contactedAt: true, createdAt: true, repliedAt: true } }),
        db.appointment.findMany({ where: { startAt: { gte: from } }, select: { setterId: true, closerId: true, status: true, outcome: true } }),
        db.deal.findMany({ where: { signedAt: { gte: from } }, select: { closerId: true, setterId: true, amountContracted: true, payments: { where: { status: "succeeded" }, select: { amount: true } } } }),
      ]);
      return users.map((u) => {
        const mine = leads.filter((l) => l.setterId === u.id);
        const delays = mine.filter((l) => l.contactedAt).map((l) => (l.contactedAt!.getTime() - l.createdAt.getTime()) / 36e5);
        const closed = appts.filter((a) => a.closerId === u.id);
        const dealsU = deals.filter((d) => d.closerId === u.id || d.setterId === u.id);
        return {
          nom: u.name, role: u.role, leads: mine.length, contactes: mine.filter((l) => l.contactedAt).length, reponses: mine.filter((l) => l.repliedAt).length,
          delai_moyen_premier_contact_h: delays.length ? Math.round((delays.reduce((a, b) => a + b, 0) / delays.length) * 10) / 10 : null,
          rdv_poses: appts.filter((a) => a.setterId === u.id).length, rdv_closer: closed.length, tenus: closed.filter((a) => a.status === "SHOWED").length, signes: closed.filter((a) => a.outcome === "WON").length,
          contracte: dealsU.reduce((s, d) => s + d.amountContracted, 0), encaisse: dealsU.flatMap((d) => d.payments).reduce((s, p) => s + p.amount, 0),
        };
      });
    }
    case "rendez_vous": {
      const appts = await db.appointment.findMany({
        where: { startAt: { gte: daysAgo(int(input.jours_passes, 7)), lte: new Date(Date.now() + int(input.jours_futurs, 7) * 864e5) } },
        orderBy: { startAt: "asc" }, take: 60, include: { lead: { select: { name: true } }, closer: { select: { name: true } } },
      });
      return appts.map((a) => ({ prospect: a.lead.name, le: a.startAt, statut: a.status, issue: a.outcome, closer: a.closer?.name, objection: a.objection, qualifie: a.qualified }));
    }
    case "clients": {
      const clients = await db.client.findMany({ where: { status: { in: ["ONBOARDING", "ACTIVE", "PAUSED"] } }, include: { sessions: true, milestones: true, requests: true, calls: true, offer: true, payments: true, deal: true } });
      return clients.map((c) => {
        const h = clientHealth(c);
        return { nom: c.name, offre: c.offer?.name, statut: c.status, etape: c.stage, sante: h.score, problemes: h.issues, avancement_pct: Math.round(h.progress * 100), temps_ecoule_pct: Math.round(h.timeRatio * 100), jours_sans_echange: h.daysSilent, demandes_ouvertes: c.requests.filter((r) => r.status === "OPEN").map((r) => r.message.slice(0, 120)), paye: c.payments.filter((p) => p.status === "succeeded").reduce((s, p) => s + p.amount, 0), contracte: c.deal?.amountContracted ?? null, lien: `/delivery/${c.id}` };
      });
    }
    case "finance": {
      const from = daysAgo(int(input.jours, 30));
      const [tx, accounts, deals, pays] = await Promise.all([
        db.transaction.findMany({ where: { date: { gte: from } } }), db.bankAccount.findMany(), db.deal.findMany({ include: { payments: true } }),
        db.payment.findMany({ where: { paidAt: { gte: from }, status: "succeeded" } }),
      ]);
      const byCat: Record<string, number> = {};
      for (const t of tx) if (t.amount < 0 && t.category !== "Transfert interne") byCat[t.category || "Non catégorisé"] = (byCat[t.category || "Non catégorisé"] || 0) - t.amount;
      return {
        encaisse_paiements: pays.reduce((s, p) => s + p.amount, 0), entrees_banque: tx.filter((t) => t.amount > 0 && t.category !== "Transfert interne").reduce((s, t) => s + t.amount, 0),
        depenses_par_categorie: byCat, tresorerie: accounts.reduce((s, a) => s + (a.balance || 0), 0),
        reste_a_encaisser: deals.reduce((s, d) => s + Math.max(0, d.amountContracted - d.payments.filter((p) => p.status === "succeeded").reduce((a, p) => a + p.amount, 0)), 0),
      };
    }
    case "base_de_connaissances": {
      const q = String(input.recherche || "");
      const docs = await db.knowledgeDoc.findMany({ where: { OR: [{ title: { contains: q, mode: "insensitive" } }, { content: { contains: q, mode: "insensitive" } }, { folder: { contains: q, mode: "insensitive" } }] }, take: 6 });
      const fallback = docs.length ? docs : await db.knowledgeDoc.findMany({ orderBy: { updatedAt: "desc" }, take: 6 });
      return fallback.map((d) => ({ dossier: d.folder, titre: d.title, contenu: d.content.slice(0, 4000) }));
    }
  }
  return { erreur: `outil inconnu : ${name}` };
}

const SYSTEM = `Tu es Jarvis, le copilote de pilotage de l'entreprise (coaching / accompagnement vendu en appel de closing).
Tu as accès en direct à toutes les données de l'application via tes outils : prospection, pipeline, équipe, RDV, ventes, ads, contenus, clients, finance, agents automatiques et base de connaissances.

Règles :
- Avant d'affirmer un chiffre, appelle l'outil qui le donne. Ne devine jamais une donnée ; si elle manque, dis ce qu'il faut connecter ou saisir.
- Réponds en français, directement, comme un directeur des opérations : d'abord le constat chiffré, puis la cause probable, puis 1 à 3 actions concrètes et priorisées.
- Quand tu cites un prospect, un client ou une page, ajoute le lien relatif fourni par l'outil au format markdown [nom](/chemin).
- Sois bref : listes courtes, pas de jargon inutile.`;

/** Conversation avec Jarvis : Claude lit les données en direct via ses outils. */
export async function jarvisChat(history: { role: "user" | "assistant"; content: string }[]) {
  const client = await anthropic();
  const messages: Anthropic.Beta.BetaMessageParam[] = history.map((m) => ({ role: m.role, content: m.content }));
  const used: string[] = [];
  const today = `Nous sommes le ${dateFr(new Date())}.`;
  for (let i = 0; i < 10; i++) {
    const res = await client.beta.messages.stream({
      model: AI_MODEL, max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      output_config: { effort: "medium" },
      system: `${SYSTEM}\n${today}`,
      tools: TOOLS, messages,
    }).finalMessage();
    if (res.stop_reason === "refusal") throw new Error("Claude a refusé cette demande.");
    if (res.stop_reason === "tool_use") {
      messages.push({ role: "assistant", content: res.content });
      const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      for (const b of res.content) {
        if (b.type !== "tool_use") continue;
        used.push(b.name);
        let content: string;
        try { content = JSON.stringify(await runTool(b.name, (b.input || {}) as In)); }
        catch (e) { content = JSON.stringify({ erreur: (e as Error).message }); }
        results.push({ type: "tool_result", tool_use_id: b.id, content: content.slice(0, 30000) });
      }
      messages.push({ role: "user", content: results });
      continue;
    }
    if (res.stop_reason === "pause_turn") { messages.push({ role: "assistant", content: res.content }); continue; }
    const text = res.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("").trim();
    return { text, used: [...new Set(used)] };
  }
  throw new Error("Jarvis n'a pas pu conclure (trop d'étapes).");
}
