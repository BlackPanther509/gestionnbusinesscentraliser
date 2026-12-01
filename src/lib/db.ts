import { PrismaClient, type LeadStatus } from "@prisma/client";

const g = globalThis as unknown as { prismaBase?: PrismaClient };
const base = g.prismaBase ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") g.prismaBase = base;

const statusOf = (data: unknown): LeadStatus | undefined => {
  const s = (data as { status?: unknown } | undefined)?.status;
  if (typeof s === "string") return s as LeadStatus;
  if (s && typeof s === "object" && "set" in s) return (s as { set: LeadStatus }).set;
  return undefined;
};

const MEDIUM: Record<string, string> = { ADS: "Pub", FORM: "Formulaire", INBOUND: "Inbound", SETTING: "Prospection", BIO: "Lien bio", REFERRAL: "Recommandation" };

/**
 * Client Prisma de l'app. Chaque changement d'étape d'un lead — quel que soit
 * l'endroit du code qui le fait (pipeline, messagerie, Calendly, vente, relances
 * automatiques) — met à jour `stageChangedAt` et ajoute une ligne d'historique.
 * C'est ce qui alimente les minuteurs et le rapport de vitesse.
 */
export const db = base.$extends({
  query: {
    lead: {
      async create({ args, query }) {
        const r = await query(args);
        const id = (r as { id?: string }).id;
        if (id) await base.leadEvent.create({ data: { leadId: id, from: null, to: statusOf(args.data) ?? "NEW" } }).catch(() => {});
        // nouveau prospect dans le pipeline : cloche + notification sur le téléphone (sans bloquer la création)
        if (id) {
          const lead = r as { name?: string; channel?: string; setterId?: string | null; medium?: string };
          const job = () => Promise.all([import("./notify"), import("./utils")]).then(([{ notify }, u]) => notify({
            kind: "LEAD", title: "🎯 Nouveau prospect",
            body: [lead.name || "Sans nom", lead.channel ? (u.PLATFORM_LABEL as Record<string, string>)[lead.channel] || lead.channel : "", lead.medium ? MEDIUM[lead.medium] || lead.medium.toLowerCase() : ""].filter(Boolean).join(" · ") + " — à contacter",
            href: `/prospection/leads/${id}`, to: [lead.setterId], tag: `lead-${id}`,
          })).catch(() => {});
          // après la réponse quand on est dans une requête (Vercel garde la fonction active), sinon tout de suite
          import("next/server").then(({ after }) => { try { after(job); } catch { void job(); } }).catch(() => void job());
        }
        return r;
      },
      async update({ args, query }) {
        const to = statusOf(args.data);
        if (!to) return query(args);
        const prev = await base.lead.findUnique({ where: args.where, select: { id: true, status: true } });
        if (!prev || prev.status === to) return query(args);
        args.data = { ...args.data, stageChangedAt: new Date() };
        const r = await query(args);
        await base.leadEvent.create({ data: { leadId: prev.id, from: prev.status, to } });
        return r;
      },
      async updateMany({ args, query }) {
        const to = statusOf(args.data);
        if (!to) return query(args);
        const moving = await base.lead.findMany({ where: { AND: [args.where ?? {}, { status: { not: to } }] }, select: { id: true, status: true } });
        args.data = { ...args.data, stageChangedAt: new Date() };
        const r = await query(args);
        if (moving.length) await base.leadEvent.createMany({ data: moving.map((l) => ({ leadId: l.id, from: l.status, to })) });
        return r;
      },
    },
  },
});

export type Db = typeof db;
