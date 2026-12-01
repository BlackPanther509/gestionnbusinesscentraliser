"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { askComptable } from "@/app/actions/finance";
import { Markdown } from "@/components/ui";

type M = { role: "user" | "assistant"; content: string };
const STARTERS = [
  "Analyse mes dépenses du mois : qu'est-ce que je peux couper ?",
  "Quels abonnements je paie et lesquels sont inutiles ?",
  "Combien je dépense en restaurants et en courses ?",
  "Quel budget mensuel perso tu me conseilles ?",
  "Combien je dois mettre de côté pour les impôts et charges ?",
];

/** Le comptable IA : il lit tes comptes en direct et te conseille sur tes dépenses (réservé au propriétaire). */
export function Comptable({ ready }: { ready: boolean }) {
  const [msgs, setMsgs] = useState<M[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" }); }, [msgs, pending]);
  const send = (text: string) => {
    if (!text.trim() || pending) return;
    const next = [...msgs, { role: "user" as const, content: text.trim() }];
    setMsgs(next); setErr(null);
    start(async () => {
      const r = await askComptable(next);
      if (r.ok) setMsgs([...next, { role: "assistant", content: r.text }]); else setErr(r.error);
    });
  };
  return (
    <div className="flex h-[520px] flex-col">
      <div ref={box} className="flex-1 space-y-3 overflow-y-auto pr-1">
        {!msgs.length && (
          <div className="space-y-2.5">
            <p className="text-[13px] text-muted">{ready ? "Je lis tes comptes Mercury et Airwallex en direct (pro et perso). Pose-moi une question sur tes dépenses ou ton budget :" : "Ajoute ta clé Claude dans Réglages → Intégrations pour activer le comptable IA."}</p>
            <div className="flex flex-wrap gap-2">{STARTERS.map((s) => <button key={s} type="button" disabled={!ready} onClick={() => send(s)} className="btn-ghost btn-sm text-left">{s}</button>)}</div>
          </div>
        )}
        {msgs.map((m, i) => m.role === "user"
          ? <div key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl px-4 py-2.5 text-[13.5px]" style={{ background: "var(--ink)", color: "var(--on-ink)" }}>{m.content}</div>
          : <div key={i} className="max-w-[95%]"><Markdown text={m.content} /></div>)}
        {pending && <div className="flex items-center gap-2 text-[13px] text-muted"><span className="inline-block h-2 w-2 animate-pulse rounded-full" style={{ background: "var(--pine)" }} />Le comptable épluche tes opérations…</div>}
        {err && <div className="text-[13px] text-red-600">{err}</div>}
      </div>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; send((f.elements.namedItem("q") as HTMLInputElement).value); f.reset(); }}>
        <input name="q" className="input" placeholder={ready ? "Pose ta question sur tes dépenses…" : "Clé Claude manquante"} disabled={pending || !ready} autoComplete="off" />
        <button className="btn" disabled={pending || !ready}>Envoyer</button>
      </form>
    </div>
  );
}
