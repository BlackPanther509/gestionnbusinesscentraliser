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
