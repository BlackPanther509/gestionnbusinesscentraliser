import Link from "next/link";
import { db } from "@/lib/db";
import { diagnostics, systemStatus } from "@/lib/jarvis";
import { lastHealth } from "@/lib/health";
import { eur, startOfDay, LEAD_STATUS_LABEL, PLATFORM_LABEL } from "@/lib/utils";
import { JarvisConsole } from "./console";

const DOT = { red: "#ff7a59", amber: "#f2c94c", green: "#6cc59a" } as const;
const hhmm = (d: Date) => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const ago = (d: Date, now: number) => { const m = Math.round((now - d.getTime()) / 60000); return m < 1 ? "à l'instant" : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.floor(m / 60)} h` : `le ${d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" })}`; };

export default async function JarvisPage() {
  const now = new Date().getTime(); // rendu à chaque requête
  const today = startOfDay();
  const month = new Date(today); month.setDate(1);
  const [alerts, status, health, leadsToday, apptsToday, cashToday, cashMonth, toSort, newLeads, moves, pays, convs, runs] = await Promise.all([
    diagnostics(), systemStatus(), lastHealth(),
    db.lead.count({ where: { createdAt: { gte: today } } }),
    db.appointment.count({ where: { startAt: { gte: today, lt: new Date(today.getTime() + 864e5) } } }),
    db.payment.aggregate({ _sum: { amount: true }, where: { paidAt: { gte: today }, status: "succeeded" } }),
    db.payment.aggregate({ _sum: { amount: true }, where: { paidAt: { gte: month }, status: "succeeded" } }),
    db.conversation.count({ where: { status: "PENDING" } }),
    db.lead.findMany({ orderBy: { createdAt: "desc" }, take: 6, select: { id: true, name: true, channel: true, createdAt: true } }),
    db.leadEvent.findMany({ where: { from: { not: null } }, orderBy: { at: "desc" }, take: 8, include: { lead: { select: { id: true, name: true } } } }),
    db.payment.findMany({ where: { status: "succeeded" }, orderBy: { paidAt: "desc" }, take: 5, include: { deal: { select: { lead: { select: { name: true } } } } } }),
    db.conversation.findMany({ where: { status: "PENDING" }, orderBy: { lastMessageAt: "desc" }, take: 5 }),
    db.agentRun.findMany({ orderBy: { startedAt: "desc" }, take: 5 }),
  ]);
  const red = alerts.filter((a) => a.level === "red").length;
  const amber = alerts.filter((a) => a.level === "amber").length;
  const level = red ? "red" : amber ? "amber" : "green";
  const ready = status.connectors.find((c) => c.key === "ANTHROPIC_API_KEY")?.ok ?? false;
  const online = status.connectors.filter((c) => c.ok).length;
  const failing = new Set((health?.checks || []).filter((c) => !c.ok).map((c) => c.key));
  const week = new Date(now - 7 * 864e5);
  const nodes = [
    ...status.agents.map((a) => ({
      id: a.job, label: a.label, ring: 0 as const,
      state: (!a.last ? "idle" : a.last.status === "ERROR" ? "error" : a.last.status === "RUNNING" ? "running" : a.last.startedAt > week ? "ok" : "idle") as "ok" | "error" | "idle" | "running",
      detail: a.last?.message || a.what,
    })),
    ...status.connectors.map((c) => ({ id: c.key, label: c.label, ring: 1 as const, state: (!c.ok ? "idle" : failing.has(c.key) ? "error" : "ok") as "ok" | "error" | "idle", detail: c.ok ? (failing.has(c.key) ? "clé refusée : voir Réglages → Intégrations" : "connecté") : "non connecté" })),
  ];
  const activeAgents = nodes.filter((n) => n.ring === 0 && n.state === "ok").length;

  // flux d'activité en direct : tout ce qui vient de se passer, du plus récent au plus ancien
  type Ev = { at: Date; color: string; text: string; href?: string };
  const feed: Ev[] = [
    ...newLeads.map((l) => ({ at: l.createdAt, color: "#5ee7ff", text: `Nouveau prospect : ${l.name} (${PLATFORM_LABEL[l.channel] || l.channel})`, href: `/prospection/leads/${l.id}` })),
    ...moves.map((e) => ({ at: e.at, color: "#9fe0c0", text: `${e.lead.name} → ${LEAD_STATUS_LABEL[e.to] || e.to}`, href: `/prospection/leads/${e.lead.id}` })),
    ...pays.map((p) => ({ at: p.paidAt, color: "#f2c94c", text: `Paiement reçu : ${eur(p.amount)}${p.deal?.lead?.name ? ` · ${p.deal.lead.name}` : ""}`, href: "/sales/paiements" })),
    ...convs.filter((c) => c.lastMessageAt).map((c) => ({ at: c.lastMessageAt!, color: "#c7a6ff", text: `Message à trier : ${c.name} (${PLATFORM_LABEL[c.platform]})`, href: `/prospection/inbox?vue=trier&conv=${c.id}` })),
    ...runs.map((r) => ({ at: r.startedAt, color: r.status === "ERROR" ? "#ff7a59" : "#6d7f78", text: `Agent « ${status.agents.find((a) => a.job === r.job)?.label || r.job} » ${r.status === "ERROR" ? "en erreur" : "exécuté"}`, href: "/reglages?tab=agents" })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 10);

  return (
    <>
      <div className="head !mb-4">
        <div className="head__lead"><div>
          <h1 className="head__title">Jarvis</h1>
          <p className="mt-1.5 max-w-2xl text-[13px] text-muted">Salle de commande : il surveille toute l&apos;entreprise en direct, te parle et te dit quoi faire.</p>
        </div></div>
        <div className="head__actions"><span className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[12px] font-semibold" style={{ background: "#0c1513", color: "#9fe0c0", border: "1px solid rgba(108,197,154,.3)" }}><span className="h-2 w-2 animate-pulse rounded-full" style={{ background: "#6cc59a" }} /> EN DIRECT · {hhmm(new Date(now))}</span></div>
      </div>

      <div className="jv-panel mb-4 grid grid-cols-2 gap-2.5 p-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="jv-kpi"><span className="jv-muted text-[11.5px]">Alertes</span><b style={{ color: red ? "#ff9a80" : amber ? "#f2c94c" : "#9fe0c0" }}>{red + amber}</b></div>
        <div className="jv-kpi"><span className="jv-muted text-[11.5px]">Leads aujourd&apos;hui</span><b>{leadsToday}</b></div>
        <div className="jv-kpi"><span className="jv-muted text-[11.5px]">RDV aujourd&apos;hui</span><b>{apptsToday}</b></div>
        <div className="jv-kpi"><span className="jv-muted text-[11.5px]">Encaissé aujourd&apos;hui</span><b>{eur(cashToday._sum.amount || 0)}</b></div>
        <div className="jv-kpi"><span className="jv-muted text-[11.5px]">Encaissé ce mois</span><b>{eur(cashMonth._sum.amount || 0)}</b></div>
        <div className="jv-kpi"><span className="jv-muted text-[11.5px]">Messages à trier</span><b>{toSort}</b></div>
      </div>

      <JarvisConsole nodes={nodes} level={level} alerts={red + amber} online={`${online}/${status.connectors.length} connecteurs · ${activeAgents} agents actifs`} ready={ready} />

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        <section className="jv-panel p-5">
          <div className="jv-title mb-3">Ce qui demande ton attention</div>
          {alerts.length ? (
            <ul className="space-y-2.5">
              {alerts.slice(0, 8).map((a, i) => (
                <li key={i}><Link href={a.href} className="flex items-start gap-3 rounded-xl px-2 py-1.5 hover:bg-white/5">
                  <i className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: DOT[a.level], boxShadow: `0 0 10px ${DOT[a.level]}` }} aria-hidden="true" />
                  <span className="min-w-0 flex-1"><span className="block text-[13.5px] font-semibold">{a.title}</span><span className="jv-muted block truncate text-[12.5px]">{a.detail}</span></span>
                  <span className="jv-muted shrink-0 text-[11px] uppercase tracking-wider">{a.area}</span>
                </Link></li>
              ))}
            </ul>
          ) : <p className="jv-muted text-[13px]">Rien à signaler. Tous les systèmes sont au vert.</p>}
        </section>
        <section className="jv-panel p-5">
          <div className="jv-title mb-3">Flux d&apos;activité en direct</div>
          {feed.length ? (
            <ol className="relative space-y-2 border-l border-white/10 pl-4">
              {feed.map((e, i) => (
                <li key={i} className="relative">
                  <i className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full" style={{ background: e.color, boxShadow: `0 0 8px ${e.color}` }} aria-hidden="true" />
                  {e.href ? <Link href={e.href} className="block text-[13px] hover:underline">{e.text}</Link> : <span className="text-[13px]">{e.text}</span>}
                  <span className="jv-muted text-[11.5px]">{ago(e.at, now)}</span>
                </li>
              ))}
            </ol>
          ) : <p className="jv-muted text-[13px]">L&apos;activité apparaîtra ici en temps réel.</p>}
        </section>
      </div>

      <section className="jv-panel mt-4 p-5">
        <div className="mb-3 flex items-center justify-between"><div className="jv-title">Agents IA &amp; connecteurs</div><Link href="/reglages?tab=integrations" className="jv-chip">Gérer</Link></div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {nodes.map((n) => {
            const c = { ok: "#6cc59a", error: "#ff7a59", idle: "#6d7f78", running: "#f2c94c" }[n.state];
            return (
              <div key={n.id} className="flex items-center gap-2.5 rounded-xl px-3 py-2" style={{ background: "rgba(255,255,255,.03)", border: "1px solid rgba(255,255,255,.06)" }}>
                <i className="h-2 w-2 shrink-0 rounded-full" style={{ background: c, boxShadow: n.state === "idle" ? undefined : `0 0 8px ${c}` }} aria-hidden="true" />
                <span className="min-w-0"><span className="block truncate text-[13px] font-semibold">{n.label}</span><span className="jv-muted block truncate text-[11.5px]">{n.ring === 0 ? "agent" : "connecteur"} · {n.detail}</span></span>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
