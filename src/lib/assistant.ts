import type Anthropic from "@anthropic-ai/sdk";
import type { LeadStatus, Platform, User } from "@prisma/client";
import { db } from "./db";
import { anthropic, AI_MODEL } from "./ai";
import { allowedSections, type SectionKey } from "./permissions";
import { LEAD_STATUS_LABEL, PLATFORM_LABEL, eur } from "./utils";

/** Ce que l'assistant montre à l'écran pendant qu'il travaille : la page, et l'élément que le curseur vient « toucher ». */
export type Ui = { path: string; target?: string; label: string };
type Ctx = { user: User; owner: boolean };
type Tool = { section: SectionKey | null; ownerOnly?: boolean; def: Anthropic.Beta.BetaTool; run: (i: Record<string, unknown>, c: Ctx) => Promise<{ result: unknown; ui?: Ui }> };

const STATUSES = Object.keys(LEAD_STATUS_LABEL) as LeadStatus[];
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const statusFrom = (v: unknown): LeadStatus | null => {
  const s = str(v).toUpperCase();
  if (STATUSES.includes(s as LeadStatus)) return s as LeadStatus;
  const byLabel = Object.entries(LEAD_STATUS_LABEL).find(([, l]) => l.toLowerCase() === str(v).toLowerCase());
  return (byLabel?.[0] as LeadStatus) || null;
};
const dateFrom = (v: unknown) => { const d = new Date(str(v)); return isNaN(d.getTime()) ? null : d; };

async function findLead(ref: unknown) {
  const q = str(ref);
  if (!q) return null;
  return (await db.lead.findUnique({ where: { id: q } }).catch(() => null))
    || db.lead.findFirst({ where: { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { equals: q, mode: "insensitive" } }, { handle: { contains: q.replace(/^@/, ""), mode: "insensitive" } }] }, orderBy: { updatedAt: "desc" } });
}
async function findUser(ref: unknown) {
  const q = str(ref);
  return q ? db.user.findFirst({ where: { active: true, OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { equals: q, mode: "insensitive" } }] } }) : null;
}

const PAGES: Record<string, string> = {
  apercu: "/", jarvis: "/ona", pipeline: "/prospection/pipeline", messagerie: "/prospection/inbox", vitesse: "/prospection/vitesse", performance: "/prospection",
  rdv: "/sales/rdv", paiements: "/sales/paiements", closing: "/sales", clients: "/delivery", banque: "/finance/banque", rentabilite: "/finance",
  ads: "/marketing/ads", reseaux: "/marketing", idees: "/marketing/idees", formation: "/savoir", taches: "/perso", reglages: "/reglages",
};
const PAGE_SECTION: Record<string, SectionKey | null> = { apercu: "apercu", jarvis: "jarvis", pipeline: "prospection", messagerie: "prospection", vitesse: "prospection", performance: "prospection", rdv: "sales", paiements: "sales", closing: "sales", clients: "delivery", banque: "finance", rentabilite: "finance", ads: "marketing", reseaux: "marketing", idees: "marketing", formation: "savoir", taches: null, reglages: null };

const TOOLS: Tool[] = [
  {
    section: null,
    def: { name: "ouvrir_page", description: "Ouvre une page de l'application à l'écran de l'utilisateur.", input_schema: { type: "object", properties: { page: { type: "string", enum: Object.keys(PAGES) } }, required: ["page"] } },
    run: async (i) => ({ result: { ouverte: i.page }, ui: { path: PAGES[str(i.page)] || "/", label: `Ouverture : ${str(i.page)}` } }),
  },
  {
    section: "prospection",
    def: { name: "chercher_prospects", description: "Cherche des prospects (nom, email, pseudo) et/ou par étape. Renvoie id, étape, canal, valeur.", input_schema: { type: "object", properties: { recherche: { type: "string" }, etape: { type: "string", enum: STATUSES }, limite: { type: "integer" } } } },
    run: async (i) => {
      const q = str(i.recherche);
      const leads = await db.lead.findMany({
        where: { ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { handle: { contains: q, mode: "insensitive" } }] } : {}), ...(statusFrom(i.etape) ? { status: statusFrom(i.etape)! } : {}) },
        orderBy: { updatedAt: "desc" }, take: Math.min(50, Number(i.limite) || 15),
        include: { setter: { select: { name: true } }, deals: { select: { amountContracted: true } } },
      });
      return { result: leads.map((l) => ({ id: l.id, nom: l.name, etape: LEAD_STATUS_LABEL[l.status], canal: PLATFORM_LABEL[l.channel], email: l.email, setter: l.setter?.name, contracte: l.deals.reduce((s, d) => s + d.amountContracted, 0), cree_le: l.createdAt })), ui: { path: "/prospection/pipeline", label: `Recherche « ${q || LEAD_STATUS_LABEL[statusFrom(i.etape) || "NEW"]} »` } };
    },
  },
  {
    section: "prospection",
    def: { name: "creer_prospect", description: "Ajoute un prospect dans le pipeline (première étape par défaut).", input_schema: { type: "object", properties: { nom: { type: "string" }, canal: { type: "string", enum: Object.keys(PLATFORM_LABEL).filter((k) => k !== "LINKEDIN") }, email: { type: "string" }, telephone: { type: "string" }, pseudo: { type: "string" }, notes: { type: "string" }, etape: { type: "string", enum: STATUSES }, setter: { type: "string", description: "nom du setter" } }, required: ["nom"] } },
    run: async (i, c) => {
      const setter = await findUser(i.setter);
      const lead = await db.lead.create({ data: { name: str(i.nom), channel: (str(i.canal) || "INSTAGRAM") as Platform, email: str(i.email) || null, phone: str(i.telephone) || null, handle: str(i.pseudo) || null, notes: str(i.notes) || null, status: statusFrom(i.etape) || "NEW", medium: "INBOUND", setterId: setter?.id ?? (c.user.role === "SETTER" ? c.user.id : null) } });
      return { result: { id: lead.id, cree: lead.name, etape: LEAD_STATUS_LABEL[lead.status] }, ui: { path: "/prospection/pipeline", target: `[data-drag="${lead.id}"]`, label: `Prospect créé : ${lead.name}` } };
    },
  },
  {
    section: "prospection",
    def: { name: "changer_etape", description: "Fait passer un prospect à une autre étape du pipeline.", input_schema: { type: "object", properties: { prospect: { type: "string", description: "id ou nom" }, etape: { type: "string", enum: STATUSES } }, required: ["prospect", "etape"] } },
    run: async (i) => {
      const lead = await findLead(i.prospect), status = statusFrom(i.etape);
      if (!lead || !status) return { result: { erreur: !lead ? "prospect introuvable" : "étape inconnue" } };
      const now = new Date();
      await db.lead.update({ where: { id: lead.id }, data: { status, contactedAt: status === "CONTACTED" && !lead.contactedAt ? now : undefined, repliedAt: ["REPLIED", "CONVERSATION"].includes(status) && !lead.repliedAt ? now : undefined } });
      return { result: { prospect: lead.name, de: LEAD_STATUS_LABEL[lead.status], vers: LEAD_STATUS_LABEL[status] }, ui: { path: "/prospection/pipeline", target: `[data-drag="${lead.id}"]`, label: `${lead.name} → ${LEAD_STATUS_LABEL[status]}` } };
    },
  },
  {
    section: "prospection",
    def: { name: "supprimer_prospect", description: "Supprime définitivement un prospect du pipeline (avec son historique). Uniquement si l'utilisateur l'a demandé explicitement. Si plusieurs prospects correspondent, renvoie la liste : demande alors lequel.", input_schema: { type: "object", properties: { prospect: { type: "string", description: "id ou nom exact" } }, required: ["prospect"] } },
    run: async (i) => {
      const q = str(i.prospect);
      const byId = await db.lead.findUnique({ where: { id: q } }).catch(() => null);
      const matches = byId ? [byId] : await db.lead.findMany({ where: { OR: [{ name: { equals: q, mode: "insensitive" } }, { handle: { equals: q.replace(/^@/, ""), mode: "insensitive" } }, { email: { equals: q, mode: "insensitive" } }] }, take: 5 });
      const list = matches.length ? matches : await db.lead.findMany({ where: { name: { contains: q, mode: "insensitive" } }, take: 5 });
      if (list.length !== 1) return { result: { erreur: list.length ? "plusieurs prospects correspondent, demande lequel" : "prospect introuvable", candidats: list.map((l) => ({ id: l.id, nom: l.name, etape: LEAD_STATUS_LABEL[l.status], canal: PLATFORM_LABEL[l.channel] })) } };
      const lead = list[0];
      await db.lead.delete({ where: { id: lead.id } });
      return { result: { supprime: lead.name }, ui: { path: "/prospection/pipeline", target: `[data-drop="${lead.status}"]`, label: `Supprimé : ${lead.name}` } };
    },
  },
  {
    section: "prospection",
    def: { name: "ajouter_note", description: "Ajoute une note (et optionnellement une date de relance) sur la fiche d'un prospect.", input_schema: { type: "object", properties: { prospect: { type: "string" }, note: { type: "string" }, relance_le: { type: "string", description: "date ISO" } }, required: ["prospect"] } },
    run: async (i) => {
      const lead = await findLead(i.prospect);
      if (!lead) return { result: { erreur: "prospect introuvable" } };
      const note = str(i.note);
      await db.lead.update({ where: { id: lead.id }, data: { ...(note ? { notes: `${lead.notes ? lead.notes + "\n" : ""}[${new Date().toLocaleDateString("fr-FR")}] ${note}` } : {}), ...(dateFrom(i.relance_le) ? { nextFollowUpAt: dateFrom(i.relance_le) } : {}) } });
      return { result: { ok: true, prospect: lead.name }, ui: { path: `/prospection/leads/${lead.id}`, target: 'textarea[name="notes"]', label: `Note ajoutée sur ${lead.name}` } };
    },
  },
  {
    section: null,
    def: { name: "creer_tache", description: "Crée une tâche (pour soi ou un membre de l'équipe).", input_schema: { type: "object", properties: { titre: { type: "string" }, description: { type: "string" }, echeance: { type: "string", description: "date ISO" }, pour: { type: "string", description: "nom du membre" }, urgent: { type: "boolean" } }, required: ["titre"] } },
    run: async (i, c) => {
      const who = (await findUser(i.pour)) || c.user;
      const t = await db.task.create({ data: { title: str(i.titre), description: str(i.description), dueDate: dateFrom(i.echeance), assigneeId: who.id, priority: i.urgent ? 1 : 2 } });
      return { result: { tache: t.title, pour: who.name }, ui: { path: "/perso", target: `[data-drag="${t.id}"]`, label: `Tâche créée : ${t.title}` } };
    },
  },
  {
    section: "sales",
    def: { name: "planifier_rdv", description: "Planifie un rendez-vous avec un prospect.", input_schema: { type: "object", properties: { prospect: { type: "string" }, date_heure: { type: "string", description: "ISO, heure de Paris" }, closer: { type: "string" }, lien_visio: { type: "string" } }, required: ["prospect", "date_heure"] } },
    run: async (i) => {
      const lead = await findLead(i.prospect), at = dateFrom(i.date_heure);
      if (!lead || !at) return { result: { erreur: !lead ? "prospect introuvable" : "date invalide" } };
      const closer = await findUser(i.closer);
      await db.appointment.create({ data: { leadId: lead.id, startAt: at, closerId: closer?.id, setterId: lead.setterId, meetingUrl: str(i.lien_visio) || null } });
      if (!["BOOKED", "WON"].includes(lead.status)) await db.lead.update({ where: { id: lead.id }, data: { status: "BOOKED" } });
      return { result: { rdv: at.toLocaleString("fr-FR", { timeZone: "Europe/Paris" }), prospect: lead.name, closer: closer?.name }, ui: { path: "/sales/rdv", label: `RDV planifié avec ${lead.name}` } };
    },
  },
  {
    section: "marketing",
    def: { name: "creer_idee", description: "Ajoute un contenu à tourner (optionnellement programmé). Uniquement un contenu lié à Tenacity Circle et à l'agence d'acquisition, qui répond à une objection précise avec une réponse claire ; jamais de contenu générique. Titre au format « TOFU · première phrase » (ou MOFU, BOFU).", input_schema: { type: "object", properties: { titre: { type: "string" }, texte: { type: "string" }, plateformes: { type: "array", items: { type: "string", enum: ["INSTAGRAM", "YOUTUBE", "TIKTOK"] } }, programmer_le: { type: "string" } }, required: ["titre"] } },
    run: async (i) => {
      const at = dateFrom(i.programmer_le);
      const idea = await db.contentIdea.create({ data: { title: str(i.titre), body: str(i.texte), platforms: (Array.isArray(i.plateformes) ? i.plateformes : []) as Platform[], status: at ? "SCHEDULED" : "IDEA", scheduledAt: at, source: "assistant" } });
      return { result: { idee: idea.title }, ui: { path: "/marketing/idees", target: `[data-drag="${idea.id}"]`, label: `Idée ajoutée : ${idea.title}` } };
    },
  },
  {
    section: "sales",
    def: { name: "creer_lien_paiement", description: "Crée un lien de paiement Stripe (1 fois ou en mensualités), éventuellement pour un prospect.", input_schema: { type: "object", properties: { nom: { type: "string" }, montant: { type: "number" }, mensualites: { type: "integer" }, prospect: { type: "string" } }, required: ["nom", "montant"] } },
    run: async (i) => {
      const lead = await findLead(i.prospect);
      const { createPaymentLink } = await import("./integrations/stripe");
      const l = await createPaymentLink({ name: str(i.nom), amount: Number(i.montant), installments: Number(i.mensualites) || 1, leadId: lead?.id });
      return { result: { lien: l.url, montant: eur(l.amount) }, ui: { path: "/sales/paiements", label: `Lien de paiement créé (${eur(l.amount)})` } };
    },
  },
  {
    section: "prospection",
    def: { name: "etat_pipeline", description: "Nombre de prospects et valeur par étape, prospects en attente depuis plus de 24 h.", input_schema: { type: "object", properties: {} } },
    run: async () => {
      const g = await db.lead.groupBy({ by: ["status"], _count: true });
      const stale = await db.lead.count({ where: { status: "NEW", contactedAt: null, createdAt: { lt: new Date(Date.now() - 864e5) } } });
      return { result: { etapes: g.map((x) => ({ etape: LEAD_STATUS_LABEL[x.status], nombre: x._count })), non_contactes_24h: stale }, ui: { path: "/prospection/pipeline", label: "Lecture du pipeline" } };
    },
  },
  {
    section: "finance", ownerOnly: true,
    def: { name: "analyse_finances", description: "(Propriétaire) Dépenses pro/perso par catégorie, abonnements, revenus, sur N jours.", input_schema: { type: "object", properties: { jours: { type: "integer" } } } },
    run: async (i) => {
      const { spending } = await import("./comptable");
      const s = await spending(Number(i.jours) || 30);
      return { result: { depenses: s.total, perso: s.personal, pro: s.business, revenus: s.income, categories: s.categories, abonnements: s.subs.slice(0, 10), abonnements_mensuels: s.subsMonthly }, ui: { path: "/finance/banque", label: "Analyse des finances" } };
    },
  },
  {
    section: "jarvis", ownerOnly: true,
    def: { name: "diagnostic", description: "(Propriétaire) Problèmes et alertes détectés en direct dans toute l'entreprise.", input_schema: { type: "object", properties: {} } },
    run: async () => { const { diagnostics } = await import("./jarvis"); return { result: await diagnostics(), ui: { path: "/ona", label: "Diagnostic de l'entreprise" } }; },
  },
];

/** Outils accessibles à ce membre : selon ses sections ; les outils sensibles seulement pour le propriétaire. */
export function toolsFor(c: Ctx) {
  const allowed = allowedSections(c.user, c.owner);
  return TOOLS.filter((t) => (!t.ownerOnly || c.owner) && (t.section === null || allowed.includes(t.section)));
}

export type Step = { t: "step"; tool: string; ui?: Ui; ok: boolean } | { t: "text"; text: string } | { t: "error"; error: string };

/** Boucle de l'assistant : chaque action est envoyée au navigateur dès qu'elle est faite (curseur en direct). */
export async function runAssistant(history: { role: "user" | "assistant"; content: string }[], c: Ctx, emit: (s: Step) => void) {
  const tools = toolsFor(c);
  const client = await anthropic();
  const pages = Object.keys(PAGES).filter((p) => { const s = PAGE_SECTION[p]; return s === null || allowedSections(c.user, c.owner).includes(s); });
  const system = `Tu es l'assistant de travail (cowork) de l'application Tenacity Dashboard. Tu agis directement dans l'app pour ${c.user.name} (${c.owner ? "propriétaire, accès complet" : `rôle ${c.user.role}`}).
- Exécute ce qu'on te demande avec tes outils, étape par étape, puis confirme en une ou deux phrases ce que tu as fait (avec les liens ou montants utiles).
- Retrouve toujours un prospect avec chercher_prospects avant d'agir s'il y a un doute ; si plusieurs correspondent, demande lequel.
- Les demandes peuvent être dictées à la voix : tolère les fautes de transcription sur les noms (cherche le plus proche) et réponds en phrases courtes, faciles à écouter.
- Supprimer un prospect est définitif : fais-le seulement si on te le demande clairement.
- N'invente jamais un id, une date ou un montant ; demande ce qui manque.
- Pages que tu peux ouvrir : ${pages.join(", ")}.
- ${c.owner ? "" : "Les finances, la banque et Ona sont réservés au propriétaire : si on te le demande, réponds que ce n'est pas accessible."}
Nous sommes le ${new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" })} (heure de Paris). Réponds en français, brièvement.`;
  const messages: Anthropic.Beta.BetaMessageParam[] = history.map((m) => ({ role: m.role, content: m.content }));
  for (let step = 0; step < 12; step++) {
    const res = await client.beta.messages.stream({
      model: AI_MODEL, max_tokens: 4000, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      output_config: { effort: "low" }, system, tools: tools.map((t) => t.def), messages,
    }).finalMessage();
    if (res.stop_reason === "refusal") throw new Error("Claude a refusé cette demande.");
    if (res.stop_reason !== "tool_use" && res.stop_reason !== "pause_turn") {
      emit({ t: "text", text: res.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("").trim() });
      return;
    }
    messages.push({ role: "assistant", content: res.content });
    if (res.stop_reason === "pause_turn") continue;
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const b of res.content) {
      if (b.type !== "tool_use") continue;
      const tool = tools.find((t) => t.def.name === b.name);
      let out: unknown;
      try {
        if (!tool) throw new Error("action non autorisée pour ce compte");
        const r = await tool.run((b.input || {}) as Record<string, unknown>, c);
        out = r.result;
        emit({ t: "step", tool: b.name, ui: r.ui, ok: !(r.result as { erreur?: string })?.erreur });
      } catch (e) {
        out = { erreur: (e as Error).message };
        emit({ t: "step", tool: b.name, ok: false });
      }
      results.push({ type: "tool_result", tool_use_id: b.id, content: JSON.stringify(out).slice(0, 20000) });
    }
    messages.push({ role: "user", content: results });
  }
  emit({ t: "text", text: "J'ai fait le maximum d'étapes possibles pour cette demande : dis-moi si je continue." });
}
