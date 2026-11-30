import Link from "next/link";
import { db } from "@/lib/db";
import { PageHeader, Badge, Empty, Notice, Avatar } from "@/components/ui";
import { Submit, AutoForm } from "@/components/forms";
import { syncInboxAction, changeLeadStatus } from "@/app/actions/prospection";
import { getConfig } from "@/lib/config";
import { LEAD_STATUS_LABEL, PLATFORM_LABEL, dateTimeFr, cn } from "@/lib/utils";
import { Composer } from "./composer";
import type { Platform, Prisma } from "@prisma/client";

export default async function Inbox({ searchParams }: { searchParams: Promise<{ lead?: string; q?: string; channel?: string; filter?: string; error?: string; notice?: string }> }) {
  const sp = await searchParams;
  const where: Prisma.LeadWhereInput = {
    messages: { some: {} },
    ...(sp.q ? { name: { contains: sp.q, mode: "insensitive" } } : {}),
    ...(sp.channel ? { channel: sp.channel as Platform } : {}),
    ...(sp.filter === "todo" ? { status: { in: ["REPLIED", "CONVERSATION", "FOLLOW_UP"] } } : {}),
  };
  const [convs, unipile] = await Promise.all([
    db.lead.findMany({ where, orderBy: { lastMessageAt: "desc" }, take: 150, include: { messages: { orderBy: { sentAt: "desc" }, take: 1 } } }),
    getConfig("UNIPILE_API_KEY"),
  ]);
  const current = sp.lead ? await db.lead.findUnique({ where: { id: sp.lead }, include: { messages: { orderBy: { sentAt: "asc" }, include: { author: true } }, setter: true } }) : null;
  const q = (o: Record<string, string | undefined>) => "?" + new URLSearchParams(Object.entries({ q: sp.q, channel: sp.channel, filter: sp.filter, lead: sp.lead, ...o }).filter(([, v]) => v) as [string, string][]).toString();
  return (
    <>
      <PageHeader title="Messagerie unifiée" subtitle={unipile ? "LinkedIn + Instagram connectés via Unipile — les messages arrivent en temps réel" : "Connecte Unipile (Réglages) pour centraliser tes DM LinkedIn & Instagram. En attendant, journalise tes échanges ici."}>
        {unipile && <form action={syncInboxAction}><Submit className="btn" pendingText="Import en cours…">Connecter et importer mes messages</Submit></form>}
      </PageHeader>
      {sp.error && <Notice tone="red">{sp.error}</Notice>}
      {sp.notice && <Notice tone="green">{sp.notice}</Notice>}
      <div className="card grid grid-cols-1 overflow-hidden !p-0 md:grid-cols-[320px_1fr]">
        <div className="flex h-[75vh] min-h-0 flex-col border-r border-zinc-200">
          <form className="space-y-2 border-b border-zinc-200 p-2">
            <input name="q" defaultValue={sp.q} placeholder="Rechercher…" className="input" />
            <div className="flex gap-1 text-xs">
              <Link href={q({ filter: undefined })} className={cn("btn-ghost btn-sm", !sp.filter && "is-on")}>Toutes</Link>
              <Link href={q({ filter: "todo" })} className={cn("btn-ghost btn-sm", sp.filter === "todo" && "is-on")}>À traiter</Link>
              <Link href={q({ channel: sp.channel === "LINKEDIN" ? undefined : "LINKEDIN" })} className={cn("btn-ghost btn-sm", sp.channel === "LINKEDIN" && "is-on")}>LinkedIn</Link>
              <Link href={q({ channel: sp.channel === "INSTAGRAM" ? undefined : "INSTAGRAM" })} className={cn("btn-ghost btn-sm", sp.channel === "INSTAGRAM" && "is-on")}>Insta</Link>
            </div>
          </form>
          <div className="flex-1 overflow-y-auto">
            {convs.length ? convs.map((l) => {
              const last = l.messages[0];
              const waiting = last?.direction === "IN";
              return (
                <Link key={l.id} href={q({ lead: l.id })} className={cn("block border-b border-zinc-100 px-3 py-2.5 hover:bg-zinc-50", sp.lead === l.id && "bg-indigo-50")}>
                  <div className="flex gap-2.5"><Avatar name={l.name} size={32} /><div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2"><span className={cn("truncate text-sm", waiting ? "font-semibold" : "font-medium")}>{waiting && <span className="mr-1 inline-block h-2 w-2 rounded-full bg-indigo-500" />}{l.name}</span><span className="shrink-0 text-[11px] text-zinc-400">{dateTimeFr(l.lastMessageAt)}</span></div>
                  <div className="truncate text-xs text-zinc-500">{last?.direction === "OUT" ? "Vous : " : ""}{last?.text}</div>
                  <div className="mt-1 flex gap-1"><Badge>{PLATFORM_LABEL[l.channel]}</Badge><Badge tone={l.status === "FOLLOW_UP" ? "amber" : l.status === "BOOKED" ? "green" : "gray"}>{LEAD_STATUS_LABEL[l.status]}</Badge></div>
                  </div></div>
                </Link>
              );
            }) : <div className="p-4"><Empty>Aucune conversation</Empty></div>}
          </div>
        </div>
        {current ? (
          <div className="flex h-[75vh] min-h-0 flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-4 py-2.5">
              <div><Link href={`/prospection/leads/${current.id}`} className="font-semibold hover:underline">{current.name}</Link> <span className="text-xs text-zinc-500">{PLATFORM_LABEL[current.channel]} · {current.setter?.name || "non assigné"}</span></div>
              <div className="flex items-center gap-2">
                {current.profileUrl && <a href={current.profileUrl} target="_blank" className="btn-ghost btn-sm">Ouvrir sur {PLATFORM_LABEL[current.channel]} ↗</a>}
                <AutoForm action={changeLeadStatus}><input type="hidden" name="id" value={current.id} /><select name="status" defaultValue={current.status} className="input !py-1 !text-xs">{Object.entries(LEAD_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></AutoForm>
              </div>
            </div>
            <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto bg-zinc-50 p-4"><div className="space-y-2">
              {current.messages.map((m) => (
                <div key={m.id} className={cn("max-w-[75%] rounded-2xl px-3 py-2 text-sm whitespace-pre-line", m.direction === "OUT" ? "tile tile--pine ml-auto !shadow-none" : "card !rounded-2xl !p-0 !px-3 !py-2 !shadow-none")}>
                  {m.text}<div className={cn("mt-1 text-[10px]", m.direction === "OUT" ? "opacity-70" : "text-zinc-400")}>{dateTimeFr(m.sentAt)}{m.author ? ` · ${m.author.name}` : ""}</div>
                </div>
              ))}
            </div></div>
            <Composer leadId={current.id} connected={!!unipile && !!current.externalChatId && !current.externalChatId.startsWith("manual-")} />
          </div>
        ) : <div className="flex items-center justify-center text-sm text-zinc-400">Sélectionne une conversation</div>}
      </div>
    </>
  );
}
