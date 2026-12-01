import Link from "next/link";
import { DragBoard } from "@/components/board";
import { MessageCircle, Trash2 } from "lucide-react";
import { Since } from "@/components/since";
import { db } from "@/lib/db";
import { PageHeader, Card, Avatar } from "@/components/ui";
import { Submit, AutoForm } from "@/components/forms";
import { saveLead, changeLeadStatus, setLeadStatus, removeLead } from "@/app/actions/prospection";
import { LEAD_STATUS_LABEL, PLATFORM_LABEL, dateFr, cn, eur, CHANNEL_OPTIONS } from "@/lib/utils";
import type { LeadStatus, Platform, Prisma } from "@prisma/client";

const COLS: LeadStatus[] = ["NEW", "CONTACTED", "FOLLOW_UP", "REPLIED", "CONVERSATION", "BOOKED", "WON", "LOST"];
// couleur = étape (comme les deals du template) : on voit d'un coup d'œil où en est chaque lead
const DOT: Record<string, string> = { NEW: "var(--faint)", CONTACTED: "var(--faint)", FOLLOW_UP: "var(--butter)", REPLIED: "var(--pine)", CONVERSATION: "var(--pine)", BOOKED: "var(--tomato)", WON: "var(--good)", LOST: "var(--faint)" };
const TILE: Record<string, string> = { NEW: "", CONTACTED: "", FOLLOW_UP: "tile--butter", REPLIED: "tile--pine", CONVERSATION: "tile--pine", BOOKED: "tile--tomato", WON: "tile--good", LOST: "opacity-70" };

export default async function Pipeline({ searchParams }: { searchParams: Promise<{ q?: string; setter?: string; channel?: string }> }) {
  const sp = await searchParams;
  const where: Prisma.LeadWhereInput = {
    ...(sp.q ? { OR: [{ name: { contains: sp.q, mode: "insensitive" } }, { email: { contains: sp.q, mode: "insensitive" } }, { handle: { contains: sp.q, mode: "insensitive" } }] } : {}),
    ...(sp.setter ? { setterId: sp.setter } : {}), ...(sp.channel ? { channel: sp.channel as Platform } : {}),
  };
  const [leads, users, links] = await Promise.all([
    db.lead.findMany({ where, include: { setter: true, _count: { select: { messages: true } }, deals: { select: { amountContracted: true, payments: { where: { status: "succeeded" }, select: { amount: true } } } } }, orderBy: { updatedAt: "desc" }, take: 800 }),
    db.user.findMany({ where: { active: true } }), db.trackingLink.findMany(),
  ]);
  return (
    <>
      <PageHeader title="Pipeline de prospection" subtitle={`${leads.length} leads`}>
        <form className="flex gap-2">
          <input name="q" defaultValue={sp.q} placeholder="Rechercher…" className="input !w-44" />
          <select name="channel" defaultValue={sp.channel} className="input !w-36"><option value="">Canal</option>{CHANNEL_OPTIONS.map((p) => <option key={p} value={p}>{PLATFORM_LABEL[p]}</option>)}</select>
          <select name="setter" defaultValue={sp.setter} className="input !w-36"><option value="">Setter</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
          <button className="btn-ghost">Filtrer</button>
        </form>
      </PageHeader>
      <div id="nouveau" className="scroll-mt-4" />
      <Card title="Ajouter un lead" className="mb-4">
        <form action={saveLead} className="grid grid-cols-2 gap-2 md:grid-cols-8">
          <input name="name" placeholder="Nom *" required className="input md:col-span-2" />
          <input name="handle" placeholder="@pseudo" className="input" />
          <input name="email" placeholder="Email" className="input" />
          <select name="channel" className="input">{CHANNEL_OPTIONS.map((p) => <option key={p} value={p}>{PLATFORM_LABEL[p]}</option>)}</select>
          <select name="medium" className="input"><option value="SETTING">Prospection</option><option value="INBOUND">Inbound</option><option value="BIO">Lien bio</option><option value="REFERRAL">Recommandation</option><option value="ADS">Pub</option></select>
          <select name="setterId" className="input"><option value="">Setter</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
          <select name="trackingLinkId" className="input"><option value="">Lien</option>{links.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
          <input name="profileUrl" placeholder="URL du profil" className="input md:col-span-3" />
          <input name="hook" placeholder="Accroche envoyée" className="input md:col-span-4" />
          <input type="hidden" name="open" value="" />
          <Submit>Ajouter</Submit>
        </form>
      </Card>
      <DragBoard move={setLeadStatus as (id: string, to: string) => Promise<void>}>
      <div className="flex gap-3 overflow-x-auto pb-4" data-board-scroll="">
        {COLS.map((c) => {
          const list = leads.filter((l) => l.status === c || (c === "LOST" && l.status === "NO_FIT"));
          const colValue = list.reduce((a, l) => a + l.deals.reduce((x, d) => x + d.amountContracted, 0), 0);
          return (
            <div key={c} data-drop={c} className="card flex w-[290px] shrink-0 flex-col !p-3">
              <div className="flex min-h-10 items-center gap-2 px-1.5 pb-2.5">
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: DOT[c], boxShadow: `0 0 0 3px color-mix(in srgb, ${DOT[c]} 22%, transparent)` }} />
                <span className="truncate text-[14.5px] font-bold tracking-tight">{LEAD_STATUS_LABEL[c]}</span>
                <span className="inline-grid h-[22px] min-w-6 place-items-center rounded-full bg-zinc-100 px-1.5 text-[11.5px] font-bold">{list.length}</span>
                {colValue > 0 && <span className="ml-auto text-[13px] font-bold">{eur(colValue)}</span>}
              </div>
              <div data-drop-list="" className="flex max-h-[70vh] min-h-24 flex-col gap-2.5 overflow-y-auto">
                {list.length === 0 && <div className="rounded-[18px] border border-dashed border-zinc-300 p-4 text-center text-xs text-zinc-500">Aucun lead</div>}
                {list.slice(0, 100).map((l) => (
                  <div key={l.id} data-drag={l.id} className={cn("tile p-3.5 text-sm", TILE[c], l.nextFollowUpAt && l.nextFollowUpAt < new Date() && "ring-2 ring-amber-400")}>
                    <div className="flex items-start gap-2.5">
                      <Avatar name={l.name} size={30} />
                      <div className="min-w-0 flex-1">
                        <Link href={`/prospection/leads/${l.id}`} className="block truncate text-[15px] font-semibold leading-tight hover:underline">{l.name}</Link>
                        <div className="muted truncate text-xs">{l.handle || l.email || PLATFORM_LABEL[l.channel]}</div>
                      </div>
                      <span className="text-[11px] font-semibold opacity-75">{PLATFORM_LABEL[l.channel]}</span>
                    </div>
                    <div className="muted mt-3 flex items-center justify-between text-xs font-semibold"><span>{l.setter?.name || "Non assigné"} · {l._count.messages} msg</span><span>{dateFr(l.lastMessageAt || l.createdAt)}</span></div>
                    {l.followUpCount > 0 && <div className="muted text-xs font-semibold">{l.followUpCount} relance(s)</div>}
                    <div className="mt-1.5 text-xs font-semibold">
                      {l.status === "NEW" && !l.contactedAt
                        ? <Since date={l.createdAt} prefix="Non contacté depuis " warnAfterH={24} />
                        : <Since date={l.stageChangedAt} prefix="Dans l'étape depuis " className="muted" />}
                      <div className="muted mt-0.5 font-medium"><Since date={l.createdAt} prefix="Dans le pipeline depuis " /></div>
                    </div>
                    {(() => {
                      const contracted = l.deals.reduce((a, d) => a + d.amountContracted, 0);
                      const paid = l.deals.flatMap((d) => d.payments).reduce((a, p) => a + p.amount, 0);
                      return contracted > 0 ? (
                        <div className="mt-2 flex items-baseline justify-between rounded-xl bg-[color-mix(in_srgb,currentColor_8%,transparent)] px-2.5 py-1.5">
                          <span className="text-[17px] font-bold tracking-tight">{eur(paid)}</span>
                          <span className="muted text-[11px] font-semibold">payés sur {eur(contracted)}</span>
                        </div>
                      ) : null;
                    })()}
                    <div className="mt-2.5 flex items-center gap-1.5">
                      <AutoForm action={changeLeadStatus} className="flex-1"><input type="hidden" name="id" value={l.id} />
                        <select name="status" defaultValue={l.status} aria-label={`Étape de ${l.name}`}>{Object.entries(LEAD_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                      </AutoForm>
                      <Link href={`/prospection/inbox?lead=${l.id}`} className="inline-grid h-8 w-8 shrink-0 place-items-center rounded-full border border-current/30 hover:bg-current/10" title="Ouvrir la conversation" aria-label={`Conversation avec ${l.name}`}><MessageCircle size={15} /></Link>
                      <form action={removeLead.bind(null, l.id)} className="shrink-0">
                        <Submit pendingText="…" confirm={`Supprimer ${l.name} du pipeline ? (historique et messages compris)`} className="inline-grid h-8 w-8 place-items-center rounded-full border border-current/30 hover:bg-[color-mix(in_srgb,var(--tomato)_18%,transparent)] hover:text-[var(--tomato)]"><Trash2 size={14} aria-label={`Supprimer ${l.name}`} /></Submit>
                      </form>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      </DragBoard>
    </>
  );
}
