import Link from "next/link";
import { PageHeader, Card, Badge, Empty } from "@/components/ui";
import { diagnostics, systemStatus } from "@/lib/jarvis";
import { dateTimeFr } from "@/lib/utils";
import { JarvisChat } from "./chat";

const DOT = { red: "var(--tomato)", amber: "var(--butter)", green: "var(--good)" } as const;

export default async function JarvisPage() {
  const [alerts, status] = await Promise.all([diagnostics(), systemStatus()]);
  const red = alerts.filter((a) => a.level === "red").length;
  const amber = alerts.filter((a) => a.level === "amber").length;
  const level = red ? "red" : amber ? "amber" : "green";
  const ready = status.connectors.find((c) => c.key === "ANTHROPIC_API_KEY")?.ok ?? false;
  const online = status.connectors.filter((c) => c.ok).length;

  return (
    <>
      <PageHeader title="Jarvis" subtitle="Le poste de pilotage : il surveille toute l'entreprise en direct, signale ce qui cloche et te dit quoi faire." />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="flex flex-col items-center justify-center text-center">
          <div className="reactor" data-level={level}>
            <span className="reactor__ring reactor__ring--a" /><span className="reactor__ring reactor__ring--b" /><span className="reactor__ring reactor__ring--c" />
            <div className="reactor__core"><div><div className="text-[26px] font-semibold leading-none tabular-nums">{red + amber}</div><div className="mt-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] opacity-80">alertes</div></div></div>
          </div>
          <div className="mt-3 text-[15px] font-semibold">{red ? "Intervention requise" : amber ? "Points à surveiller" : "Tous les systèmes sont au vert"}</div>
          <div className="mt-1 text-[12.5px] text-muted">{red} critique(s) · {amber} à surveiller · {online}/{status.connectors.length} connecteurs actifs</div>
        </Card>

        <Card title="Ce qui demande ton attention" className="lg:col-span-2" action={<span className="text-[12px] text-muted">Recalculé à chaque visite</span>}>
          {alerts.length ? (
            <ul className="divide-y divide-zinc-200">
              {alerts.slice(0, 9).map((a, i) => (
                <li key={i} className="flex items-start gap-3 py-2.5">
                  <i className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: DOT[a.level] }} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] font-semibold">{a.title}</div>
                    <div className="truncate text-[12.5px] text-muted">{a.detail}</div>
                  </div>
                  <Badge>{a.area}</Badge>
                  <Link href={a.href} className="btn-ghost btn-sm shrink-0">Voir</Link>
                </li>
              ))}
            </ul>
          ) : <Empty>Rien à signaler. Continue comme ça.</Empty>}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-5">
        <div className="xl:col-span-3"><JarvisChat ready={ready} /></div>
        <div className="space-y-4 xl:col-span-2">
          <Card title="Agents IA & automatisations" action={<Link href="/reglages?tab=agents" className="btn-ghost btn-sm">Gérer</Link>}>
            <ul className="space-y-2.5">
              {status.agents.map((a) => (
                <li key={a.job} className="flex items-start gap-3">
                  <i className="mt-1.5 h-2 w-2 shrink-0 rounded-full" aria-hidden="true" style={{ background: !a.last ? "var(--faint)" : a.last.status === "ERROR" ? "var(--tomato)" : a.last.status === "RUNNING" ? "var(--butter)" : "var(--good)" }} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-semibold">{a.label}</div>
                    <div className="truncate text-[12px] text-muted">{a.last ? `${a.last.status === "ERROR" ? "Erreur" : "Dernier passage"} : ${dateTimeFr(a.last.startedAt)}${a.last.message ? ` · ${a.last.message}` : ""}` : a.what}</div>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="Connecteurs" action={<Link href="/reglages?tab=integrations" className="btn-ghost btn-sm">Connecter</Link>}>
            <div className="flex flex-wrap gap-2">
              {status.connectors.map((c) => <span key={c.key} className="spill"><i style={{ background: c.ok ? "var(--good)" : "var(--faint)" }} />{c.label}</span>)}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
