"use client";
import { useState, useTransition, useRef, useEffect } from "react";
import { askAssistant } from "@/app/actions/savoir";
import { Markdown } from "@/components/ui";

type M = { role: "user" | "assistant"; content: string };
const STARTERS = ["Fais-moi le bilan de mes 30 derniers jours et 3 priorités", "Quelle source d'acquisition me rapporte le plus ?", "Où est-ce que je perds le plus de leads ?", "Comment réduire mes dépenses ?", "Écris-moi un script pour l'objection « c'est trop cher »"];

export function Chat() {
  const [msgs, setMsgs] = useState<M[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const bottom = useRef<HTMLDivElement>(null);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, pending]);
  const send = (text: string) => {
    if (!text.trim()) return;
    const next = [...msgs, { role: "user" as const, content: text }];
    setMsgs(next); setErr(null);
    start(async () => {
      const r = await askAssistant(next);
      if (r.ok) setMsgs([...next, { role: "assistant", content: r.text }]); else setErr(r.error);
    });
  };
  return (
    <div className="card flex h-[75vh] flex-col !p-0">
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {!msgs.length && <div className="space-y-2"><p className="text-sm text-zinc-500">Je connais tes chiffres (leads, RDV, ventes, cash, dépenses, clients, contenus) et toute ta base de connaissances. Pose-moi une question :</p>
          <div className="flex flex-wrap gap-2">{STARTERS.map((s) => <button key={s} onClick={() => send(s)} className="btn-ghost btn-sm">{s}</button>)}</div></div>}
        {msgs.map((m, i) => <div key={i} className={m.role === "user" ? "ml-auto max-w-[80%] rounded-2xl bg-gradient-to-br from-indigo-600 to-indigo-700 px-4 py-2.5 text-sm text-white" : "max-w-[90%]"}>{m.role === "user" ? m.content : <Markdown text={m.content} />}</div>)}
        {pending && <div className="text-sm text-zinc-400">Claude analyse tes données…</div>}
        {err && <div className="text-sm text-red-600">{err}</div>}
        <div ref={bottom} />
      </div>
      <form className="flex gap-2 border-t border-zinc-200 p-3" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; send((f.elements.namedItem("q") as HTMLInputElement).value); f.reset(); }}>
        <input name="q" className="input" placeholder="Pose ta question…" disabled={pending} autoComplete="off" />
        <button className="btn" disabled={pending}>Envoyer</button>
        {msgs.length > 0 && <button type="button" className="btn-ghost" onClick={() => setMsgs([])}>Nouveau</button>}
      </form>
    </div>
  );
}
