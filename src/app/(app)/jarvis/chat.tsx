"use client";
import { useState, useTransition, useRef, useEffect } from "react";
import { askJarvis } from "@/app/actions/savoir";
import { Markdown } from "@/components/ui";

type M = { role: "user" | "assistant"; content: string; used?: string[] };
const TOOL_LABEL: Record<string, string> = {
  diagnostic: "diagnostic", kpis: "chiffres clés", acquisition: "rentabilité & ads", pipeline: "pipeline", chercher_leads: "prospects", equipe: "équipe",
  rendez_vous: "rendez-vous", clients: "clients", finance: "finance", base_de_connaissances: "base de connaissances", agents: "agents",
};
const STARTERS = [
  "Fais le diagnostic complet : qu'est-ce que je dois régler en priorité cette semaine ?",
  "Mes pubs sont-elles rentables ? Quelles créas couper, lesquelles pousser ?",
  "Quels prospects attendent une réponse et qui doit s'en occuper ?",
  "Où est-ce que je perds le plus de prospects dans mon process ?",
  "Quel membre de l'équipe a besoin d'aide, et sur quoi ?",
  "Quels clients risquent de ne pas renouveler ?",
];

export function JarvisChat({ ready }: { ready: boolean }) {
  const [msgs, setMsgs] = useState<M[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" }); }, [msgs, pending]);
  const send = (text: string) => {
    if (!text.trim() || pending) return;
    const next = [...msgs, { role: "user" as const, content: text }];
    setMsgs(next); setErr(null);
    start(async () => {
      const r = await askJarvis(next.map(({ role, content }) => ({ role, content })));
      if (r.ok) setMsgs([...next, { role: "assistant", content: r.text, used: r.used }]); else setErr(r.error);
    });
  };
  return (
    <section className="card flex h-[72vh] min-h-[460px] flex-col !p-0">
      <div className="card__head !mb-0 border-b border-zinc-200 px-5 py-4">
        <h2 className="card__title">Parler à Jarvis</h2>
        <div className="card__tools">{msgs.length > 0 && <button type="button" className="btn-ghost btn-sm" onClick={() => { setMsgs([]); setErr(null); }}>Nouvelle conversation</button>}</div>
      </div>
      <div ref={box} className="flex-1 space-y-4 overflow-y-auto p-5">
        {!msgs.length && (
          <div className="space-y-3">
            <p className="text-[13.5px] text-muted">{ready ? "Jarvis lit en direct tes leads, ton pipeline, tes RDV, tes pubs, tes clients, ta trésorerie et ta base de connaissances. Demande-lui ce qui cloche et comment l'améliorer :" : "Ajoute ta clé Claude dans Réglages → Intégrations pour activer Jarvis."}</p>
            <div className="flex flex-wrap gap-2">{STARTERS.map((s) => <button key={s} type="button" disabled={!ready} onClick={() => send(s)} className="btn-ghost btn-sm text-left">{s}</button>)}</div>
          </div>
        )}
        {msgs.map((m, i) => m.role === "user"
          ? <div key={i} className="ml-auto w-fit max-w-[80%] rounded-2xl px-4 py-2.5 text-[13.5px]" style={{ background: "var(--ink)", color: "var(--on-ink)" }}>{m.content}</div>
          : <div key={i} className="max-w-[92%]">
              {m.used?.length ? <div className="mb-1.5 flex flex-wrap gap-1.5">{m.used.map((u) => <span key={u} className="spill"><i style={{ background: "var(--pine)" }} />{TOOL_LABEL[u] || u}</span>)}</div> : null}
              <Markdown text={m.content} />
            </div>)}
        {pending && <div className="flex items-center gap-2 text-[13px] text-muted"><span className="inline-block h-2 w-2 animate-pulse rounded-full" style={{ background: "var(--pine)" }} />Jarvis consulte tes données…</div>}
        {err && <div className="text-[13px] text-red-600">{err}</div>}
      </div>
      <form className="flex gap-2 border-t border-zinc-200 p-3" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; send((f.elements.namedItem("q") as HTMLInputElement).value); f.reset(); }}>
        <input name="q" className="input" placeholder={ready ? "Pose ta question à Jarvis…" : "Clé Claude manquante"} disabled={pending || !ready} autoComplete="off" />
        <button className="btn btn--primary" disabled={pending || !ready}>Envoyer</button>
      </form>
    </section>
  );
}
