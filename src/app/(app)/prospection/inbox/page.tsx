import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { PageHeader, Badge, Empty, Notice, Avatar } from "@/components/ui";
import { Submit, AutoForm } from "@/components/forms";
import { syncInboxAction, changeLeadStatus, transferConversationAction, ignoreConversation, restoreConversation, replyConversation } from "@/app/actions/prospection";
import { getConfig } from "@/lib/config";
import { LEAD_STATUS_LABEL, PLATFORM_LABEL, dateTimeFr, cn } from "@/lib/utils";
import { Composer } from "./composer";
import type { Platform, Prisma } from "@prisma/client";

const NETWORKS: Platform[] = ["INSTAGRAM", "LINKEDIN", "FACEBOOK", "YOUTUBE", "TIKTOK"];
const SHORT: Record<string, string> = { INSTAGRAM: "Insta", LINKEDIN: "LinkedIn", FACEBOOK: "Facebook", YOUTUBE: "YouTube", TIKTOK: "TikTok" };

export default async function Inbox({ searchParams }: { searchParams: Promise<{ lead?: string; conv?: string; q?: string; channel?: string; filter?: string; vue?: string; error?: string; notice?: string }> }) {
  const sp = await searchParams;
  const me = await requireUser();
  const vue = sp.vue === "trier" || sp.vue === "ignorees" ? sp.vue : sp.lead ? "pipeline" : sp.vue === "pipeline" ? "pipeline" : "trier";
  const channel = NETWORKS.includes(sp.channel as Platform) ? (sp.channel as Platform) : undefined;

  const leadWhere: Prisma.LeadWhereInput = {
    messages: { some: {} },
    ...(sp.q ? { name: { contains: sp.q, mode: "insensitive" } } : {}),
    ...(channel ? { channel } : {}),
    ...(sp.filter === "todo" ? { status: { in: ["REPLIED", "CONVERSATION", "FOLLOW_UP"] } } : {}),
  };
  const convWhere: Prisma.ConversationWhereInput = {
    status: vue === "ignorees" ? "IGNORED" : "PENDING",
    ...(sp.q ? { name: { contains: sp.q, mode: "insensitive" } } : {}),
    ...(channel ? { platform: channel } : {}),
  };
  const [leads, convs, pending, ignored, unipile, users] = await Promise.all([
    vue === "pipeline" ? db.lead.findMany({ where: leadWhere, orderBy: { lastMessageAt: "desc" }, take: 150, include: { messages: { orderBy: { sentAt: "desc" }, take: 1 } } }) : Promise.resolve([]),
    vue !== "pipeline" ? db.conversation.findMany({ where: convWhere, orderBy: { lastMessageAt: "desc" }, take: 200 }) : Promise.resolve([]),
    db.conversation.count({ where: { status: "PENDING" } }),
    db.conversation.count({ where: { status: "IGNORED" } }),
    getConfig("UNIPILE_API_KEY"),
    db.user.findMany({ where: { active: true, role: { not: "DELIVERY" } }, select: { id: true, name: true } }),
  ]);
  const current = vue === "pipeline" && sp.lead ? await db.lead.findUnique({ where: { id: sp.lead }, include: { messages: { orderBy: { sentAt: "asc" }, include: { author: true } }, setter: true } }) : null;
  const conv = vue !== "pipeline" && sp.conv ? await db.conversation.findUnique({ where: { id: sp.conv }, include: { messages: { orderBy: { sentAt: "asc" } } } }) : null;
  if (conv?.unread) await db.conversation.update({ where: { id: conv.id }, data: { unread: 0 } });
  const q = (o: Record<string, string | undefined>) => "?" + new URLSearchParams(Object.entries({ vue, q: sp.q, channel: sp.channel, filter: sp.filter, lead: sp.lead, conv: sp.conv, ...o }).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <>
      <PageHeader title="Messagerie unifiée" subtitle="Tous tes messages Instagram, LinkedIn, Facebook et commentaires YouTube arrivent dans « À trier ». Rien n'entre dans le pipeline sans ton accord.">
        {unipile && <form action={syncInboxAction}><Submit className="btn" pendingText="Import en cours…">Importer mes messages</Submit></form>}
      </PageHeader>
      {sp.error && <Notice tone="red">{sp.error}</Notice>}
      {sp.notice && <Notice tone="green">{sp.notice}</Notice>}
      <div className="seg mb-4">
        <Link href="?vue=trier" className={cn("seg__btn", vue === "trier" && "is-on")}>À trier{pending ? ` (${pending})` : ""}</Link>
        <Link href="?vue=pipeline" className={cn("seg__btn", vue === "pipeline" && "is-on")}>Dans le pipeline</Link>
        <Link href="?vue=ignorees" className={cn("seg__btn", vue === "ignorees" && "is-on")}>Ignorées{ignored ? ` (${ignored})` : ""}</Link>
      </div>

      <div className="card grid grid-cols-1 overflow-hidden !p-0 md:grid-cols-[330px_1fr]">
        <div className="flex h-[75vh] min-h-0 flex-col border-r border-zinc-200">
          <form className="space-y-2 border-b border-zinc-200 p-2">
            <input type="hidden" name="vue" value={vue} />
            <input name="q" defaultValue={sp.q} placeholder="Rechercher…" className="input" />
            <div className="flex flex-wrap gap-1 text-xs">
              {vue === "pipeline" && <Link href={q({ filter: sp.filter === "todo" ? undefined : "todo" })} className={cn("btn-ghost btn-sm", sp.filter === "todo" && "is-on")}>À traiter</Link>}
              {NETWORKS.map((n) => <Link key={n} href={q({ channel: sp.channel === n ? undefined : n, conv: undefined, lead: undefined })} className={cn("btn-ghost btn-sm", sp.channel === n && "is-on")}>{SHORT[n]}</Link>)}
            </div>
          </form>
          <div className="flex-1 overflow-y-auto">
            {vue === "pipeline" ? (leads.length ? leads.map((l) => {
              const last = l.messages[0];
              const waiting = last?.direction === "IN";
              return (
                <Link key={l.id} href={q({ lead: l.id })} className={cn("block border-b border-zinc-100 px-3 py-2.5 hover:bg-zinc-50", sp.lead === l.id && "bg-zinc-100")}>
                  <div className="flex gap-2.5"><Avatar name={l.name} size={32} /><div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2"><span className={cn("truncate text-sm", waiting ? "font-semibold" : "font-medium")}>{waiting && <span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: "var(--pine)" }} />}{l.name}</span><span className="shrink-0 text-[11px] text-muted">{dateTimeFr(l.lastMessageAt)}</span></div>
                    <div className="truncate text-xs text-muted">{last?.direction === "OUT" ? "Toi : " : ""}{last?.text}</div>
                    <div className="mt-1 flex gap-1"><Badge>{PLATFORM_LABEL[l.channel]}</Badge><Badge tone={l.status === "FOLLOW_UP" ? "amber" : l.status === "BOOKED" ? "green" : "gray"}>{LEAD_STATUS_LABEL[l.status]}</Badge></div>
                  </div></div>
                </Link>
              );
            }) : <div className="p-4"><Empty>Aucune conversation dans le pipeline.</Empty></div>)
            : (convs.length ? convs.map((c) => (
              <Link key={c.id} href={q({ conv: c.id })} className={cn("block border-b border-zinc-100 px-3 py-2.5 hover:bg-zinc-50", sp.conv === c.id && "bg-zinc-100")}>
                <div className="flex gap-2.5"><Avatar name={c.name} size={32} /><div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2"><span className={cn("truncate text-sm", c.unread ? "font-semibold" : "font-medium")}>{c.unread > 0 && <span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: "var(--pine)" }} />}{c.name}</span><span className="shrink-0 text-[11px] text-muted">{dateTimeFr(c.lastMessageAt)}</span></div>
                  <div className="truncate text-xs text-muted">{c.lastText}</div>
                  <div className="mt-1 flex gap-1"><Badge>{PLATFORM_LABEL[c.platform]}</Badge>{c.unread > 0 && <Badge tone="green">{c.unread} nouveau{c.unread > 1 ? "x" : ""}</Badge>}</div>
                </div></div>
              </Link>
            )) : <div className="p-4"><Empty>{vue === "ignorees" ? "Aucune conversation ignorée." : unipile ? "Rien à trier. Clique sur « Importer mes messages » pour récupérer tes conversations." : "Connecte Unipile dans Réglages → Intégrations pour recevoir tes DM Instagram, LinkedIn et Facebook."}</Empty></div>)}
          </div>
        </div>

        {vue === "pipeline" && current ? (
          <div className="flex h-[75vh] min-h-0 flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-4 py-2.5">
              <div><Link href={`/prospection/leads/${current.id}`} className="font-semibold hover:underline">{current.name}</Link> <span className="text-xs text-muted">{PLATFORM_LABEL[current.channel]} · {current.setter?.name || "non assigné"}</span></div>
              <div className="flex items-center gap-2">
                {current.profileUrl && <a href={current.profileUrl} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">Ouvrir sur {PLATFORM_LABEL[current.channel]} ↗</a>}
                <AutoForm action={changeLeadStatus}><input type="hidden" name="id" value={current.id} /><select name="status" defaultValue={current.status} className="input !py-1 !text-xs">{Object.entries(LEAD_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></AutoForm>
              </div>
            </div>
            <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto bg-zinc-50 p-4"><div className="space-y-2">
              {current.messages.map((m) => (
                <div key={m.id} className={cn("max-w-[75%] rounded-2xl px-3 py-2 text-sm whitespace-pre-line", m.direction === "OUT" ? "tile tile--pine ml-auto !shadow-none" : "card !rounded-2xl !p-0 !px-3 !py-2 !shadow-none")}>
                  {m.text}<div className={cn("mt-1 text-[10px]", m.direction === "OUT" ? "opacity-70" : "text-muted")}>{dateTimeFr(m.sentAt)}{m.author ? ` · ${m.author.name}` : ""}</div>
                </div>
              ))}
            </div></div>
            <Composer leadId={current.id} connected={!!unipile && !!current.externalChatId && !current.externalChatId.startsWith("manual-")} />
          </div>
        ) : vue !== "pipeline" && conv ? (
          <div className="flex h-[75vh] min-h-0 flex-col">
            <div className="border-b border-zinc-200 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0"><span className="font-semibold">{conv.name}</span> <span className="text-xs text-muted">{PLATFORM_LABEL[conv.platform]}{conv.context ? ` · ${conv.context}` : ""}</span></div>
                {conv.profileUrl && <a href={conv.profileUrl} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">Voir le profil ↗</a>}
              </div>
              {conv.status === "PENDING" ? (
                <form action={transferConversationAction} className="mt-3 flex flex-wrap items-end gap-2 rounded-[16px] border border-zinc-200 p-2.5">
                  <input type="hidden" name="id" value={conv.id} />
                  <div className="text-[13px] font-semibold">Envoyer cette personne dans le pipeline ?</div>
                  <select name="setterId" defaultValue={me.role === "SETTER" ? me.id : ""} className="input !w-auto !py-1.5 !text-xs" aria-label="Setter"><option value="">Setter : personne</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
                  <select name="status" defaultValue="" className="input !w-auto !py-1.5 !text-xs" aria-label="Étape"><option value="">Étape : automatique</option>{["NEW", "CONTACTED", "REPLIED", "CONVERSATION", "BOOKED"].map((k) => <option key={k} value={k}>{LEAD_STATUS_LABEL[k]}</option>)}</select>
                  <Submit className="btn btn--primary btn-sm" pendingText="Ajout…">Oui, l&apos;ajouter au pipeline</Submit>
                  <Submit formAction={ignoreConversation.bind(null, conv.id)} className="btn-ghost btn-sm">Non, ignorer</Submit>
                </form>
              ) : (
                <form action={restoreConversation.bind(null, conv.id)} className="mt-3 flex items-center gap-2"><span className="text-[12.5px] text-muted">Conversation ignorée : elle revient d&apos;elle-même dans « À trier » si la personne t&apos;écrit à nouveau.</span><Submit className="btn-ghost btn-sm">Remettre à trier</Submit></form>
              )}
            </div>
            <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto bg-zinc-50 p-4"><div className="space-y-2">
              {conv.messages.map((m) => (
                <div key={m.id} className={cn("max-w-[75%] rounded-2xl px-3 py-2 text-sm whitespace-pre-line", m.direction === "OUT" ? "tile tile--pine ml-auto !shadow-none" : "card !rounded-2xl !p-0 !px-3 !py-2 !shadow-none")}>
                  {m.text}<div className={cn("mt-1 text-[10px]", m.direction === "OUT" ? "opacity-70" : "text-muted")}>{dateTimeFr(m.sentAt)}</div>
                </div>
              ))}
            </div></div>
            {conv.platform !== "YOUTUBE" && unipile ? (
              <form action={replyConversation} className="flex gap-2 border-t border-zinc-200 p-3">
                <input type="hidden" name="id" value={conv.id} />
                <input name="text" className="input" placeholder={`Répondre sur ${PLATFORM_LABEL[conv.platform]} (sans l'ajouter au CRM)…`} autoComplete="off" />
                <Submit className="btn" pendingText="Envoi…">Envoyer</Submit>
              </form>
            ) : <div className="border-t border-zinc-200 p-3 text-[12.5px] text-muted">{conv.platform === "YOUTUBE" ? "Réponds au commentaire depuis YouTube Studio ; ajoute la personne au pipeline si elle est intéressée." : "Connecte Unipile pour répondre depuis l'app."}</div>}
          </div>
        ) : <div className="flex items-center justify-center p-6 text-center text-sm text-muted">{vue === "pipeline" ? "Sélectionne une conversation" : "Sélectionne une conversation pour la lire et décider si elle va dans le pipeline."}</div>}
      </div>
    </>
  );
}
