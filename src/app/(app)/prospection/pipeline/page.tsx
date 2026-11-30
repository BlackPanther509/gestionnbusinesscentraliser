import Link from "next/link";
import { db } from "@/lib/db";
import { PageHeader, Card, Badge } from "@/components/ui";
import { Submit, AutoForm } from "@/components/forms";
import { saveLead, changeLeadStatus } from "@/app/actions/prospection";
import { LEAD_STATUS_LABEL, PLATFORM_LABEL, dateFr, cn } from "@/lib/utils";
import type { LeadStatus, Platform, Prisma } from "@prisma/client";

const COLS: LeadStatus[] = ["NEW", "CONTACTED", "FOLLOW_UP", "REPLIED", "CONVERSATION", "BOOKED", "WON", "LOST"];

export default async function Pipeline({ searchParams }: { searchParams: Promise<{ q?: string; setter?: string; channel?: string }> }) {
  const sp = await searchParams;
  const where: Prisma.LeadWhereInput = {
    ...(sp.q ? { OR: [{ name: { contains: sp.q, mode: "insensitive" } }, { email: { contains: sp.q, mode: "insensitive" } }, { handle: { contains: sp.q, mode: "insensitive" } }] } : {}),
    ...(sp.setter ? { setterId: sp.setter } : {}), ...(sp.channel ? { channel: sp.channel as Platform } : {}),
  };
  const [leads, users, links] = await Promise.all([
    db.lead.findMany({ where, include: { setter: true, _count: { select: { messages: true } } }, orderBy: { updatedAt: "desc" }, take: 800 }),
    db.user.findMany({ where: { active: true } }), db.trackingLink.findMany(),
  ]);
  return (
    <>
      <PageHeader title="Pipeline de prospection" subtitle={`${leads.length} leads`}>
        <form className="flex gap-2">
          <input name="q" defaultValue={sp.q} placeholder="Rechercher…" className="input !w-44" />
          <select name="channel" defaultValue={sp.channel} className="input !w-36"><option value="">Canal</option>{Object.keys(PLATFORM_LABEL).map((p) => <option key={p} value={p}>{PLATFORM_LABEL[p]}</option>)}</select>
          <select name="setter" defaultValue={sp.setter} className="input !w-36"><option value="">Setter</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
          <button className="btn-ghost">Filtrer</button>
        </form>
      </PageHeader>
      <Card title="Ajouter un lead" className="mb-4">
        <form action={saveLead} className="grid grid-cols-2 gap-2 md:grid-cols-8">
          <input name="name" placeholder="Nom *" required className="input md:col-span-2" />
          <input name="handle" placeholder="@pseudo" className="input" />
          <input name="email" placeholder="Email" className="input" />
          <select name="channel" className="input">{Object.keys(PLATFORM_LABEL).map((p) => <option key={p} value={p}>{PLATFORM_LABEL[p]}</option>)}</select>
          <select name="medium" className="input"><option value="SETTING">Prospection</option><option value="INBOUND">Inbound</option><option value="BIO">Lien bio</option><option value="REFERRAL">Recommandation</option><option value="ADS">Pub</option></select>
          <select name="setterId" className="input"><option value="">Setter</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
          <select name="trackingLinkId" className="input"><option value="">Lien</option>{links.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
          <input name="profileUrl" placeholder="URL du profil" className="input md:col-span-3" />
          <input name="hook" placeholder="Accroche envoyée" className="input md:col-span-4" />
          <input type="hidden" name="open" value="" />
          <Submit>Ajouter</Submit>
        </form>
      </Card>
      <div className="flex gap-3 overflow-x-auto pb-4">
        {COLS.map((c) => {
          const list = leads.filter((l) => l.status === c || (c === "LOST" && l.status === "NO_FIT"));
          return (
            <div key={c} className="w-64 shrink-0 rounded-xl bg-zinc-100/70 p-2.5">
              <div className="mb-2 px-1 text-sm font-semibold">{LEAD_STATUS_LABEL[c]} <span className="text-zinc-400">{list.length}</span></div>
              <div className="max-h-[70vh] space-y-2 overflow-y-auto">
                {list.slice(0, 100).map((l) => (
                  <div key={l.id} className={cn("rounded-lg border bg-white/[0.05] p-2.5 text-sm shadow-sm", l.nextFollowUpAt && l.nextFollowUpAt < new Date() ? "border-amber-300" : "border-zinc-200")}>
                    <div className="flex items-start justify-between gap-1"><Link href={`/prospection/leads/${l.id}`} className="font-medium hover:underline">{l.name}</Link><Badge>{PLATFORM_LABEL[l.channel]}</Badge></div>
                    <div className="mt-0.5 text-xs text-zinc-500">{l.setter?.name || "—"} · {l._count.messages} msg · {dateFr(l.lastMessageAt || l.createdAt)}</div>
                    {l.followUpCount > 0 && <div className="text-xs text-amber-600">{l.followUpCount} relance(s)</div>}
                    <div className="mt-2 flex items-center gap-1">
                      <AutoForm action={changeLeadStatus} className="flex-1"><input type="hidden" name="id" value={l.id} />
                        <select name="status" defaultValue={l.status} className="input !py-1 !text-xs">{Object.entries(LEAD_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                      </AutoForm>
                      <Link href={`/prospection/inbox?lead=${l.id}`} className="btn-ghost btn-sm" title="Conversation">💬</Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
