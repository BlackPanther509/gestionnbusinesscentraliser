"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Sparkles, X, Send, Minus } from "lucide-react";
import { Markdown } from "./ui";

type Ui = { path: string; target?: string; label: string };
type Step = { t: "step"; tool: string; ui?: Ui; ok: boolean } | { t: "text"; text: string } | { t: "error"; error: string };
type M = { role: "user" | "assistant"; content: string; steps?: { label: string; ok: boolean }[] };

const STARTERS = [
  "Ajoute Sarah Martin d'Instagram dans le pipeline",
  "Quels prospects attendent depuis plus de 24 h ?",
  "Crée-moi une tâche : relancer les devis vendredi",
  "Passe Thomas en « RDV réservé »",
];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Assistant « cowork » : une petite bulle de chat sur toutes les pages. Il agit dans l'app
 * (prospects, étapes, tâches, RDV, idées, liens de paiement…) et on voit son curseur
 * aller toucher chaque élément en temps réel, y compris sur téléphone.
 */
export function Cowork({ ready, firstName }: { ready: boolean; firstName: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [mini, setMini] = useState(false);
  const [msgs, setMsgs] = useState<M[]>([]);
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState<string>("");
  const cursor = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const path = useRef(pathname);
  const queue = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => { path.current = pathname; }, [pathname]);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" }); }, [msgs, live]);
  useEffect(() => { try { const s = sessionStorage.getItem("cowork:msgs"); if (s) setTimeout(() => setMsgs(JSON.parse(s)), 0); } catch { /* indisponible */ } }, []);
  useEffect(() => { try { sessionStorage.setItem("cowork:msgs", JSON.stringify(msgs.slice(-20))); } catch { /* indisponible */ } }, [msgs]);

  /** Déplace le curseur vers un point de l'écran (animation fluide). */
  const moveCursor = async (x: number, y: number, ms = 650) => {
    const c = cursor.current;
    if (!c) return;
    c.style.opacity = "1";
    c.style.transition = `transform ${ms}ms cubic-bezier(.2,.8,.2,1), opacity .2s`;
    c.style.transform = `translate(${x}px, ${y}px)`;
    await sleep(ms + 40);
  };
  const click = async () => {
    const c = cursor.current;
    if (!c) return;
    c.dataset.click = "1"; await sleep(380); delete c.dataset.click;
  };

  /** Joue une action à l'écran : ouvre la page, trouve l'élément, y amène le curseur, le met en évidence. */
  const play = (ui: Ui) => {
    queue.current = queue.current.then(async () => {
      setLive(ui.label);
      const vw = window.innerWidth, vh = window.innerHeight;
      const small = vw < 640;
      if (small) setMini(true); // sur téléphone, le chat se replie pour laisser voir l'action
      if (path.current !== ui.path.split("#")[0]) {
        await moveCursor(small ? vw / 2 : 140, small ? 80 : 200, 500);
        await click();
        router.push(ui.path);
        for (let i = 0; i < 40 && path.current !== ui.path.split("#")[0]; i++) await sleep(100);
      }
      router.refresh();
      let el: Element | null = null;
      for (let i = 0; i < 30 && ui.target; i++) { el = document.querySelector(ui.target); if (el) break; await sleep(150); if (i === 10) router.refresh(); }
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
        await sleep(450);
        const r = el.getBoundingClientRect();
        await moveCursor(Math.min(vw - 30, r.left + Math.min(r.width / 2, 60)), Math.min(vh - 30, r.top + Math.min(r.height / 2, 28)));
        await click();
        el.classList.add("cowork-flash");
        setTimeout(() => el?.classList.remove("cowork-flash"), 2200);
      } else {
        await moveCursor(vw / 2, Math.min(vh / 3, 260));
        await click();
      }
      await sleep(250);
    });
    return queue.current;
  };

  const send = async (text: string) => {
    if (!text.trim() || busy) return;
    const next: M[] = [...msgs, { role: "user", content: text.trim() }];
    setMsgs(next); setBusy(true); setLive("Je regarde…");
    const steps: { label: string; ok: boolean }[] = [];
    let answer = "";
    // le curseur apparaît depuis la bulle de chat
    const c = cursor.current;
    if (c) { c.style.transition = "none"; c.style.transform = `translate(${window.innerWidth - 60}px, ${window.innerHeight - 140}px)`; c.style.opacity = "1"; }
    try {
      const res = await fetch("/api/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: next.map(({ role, content }) => ({ role, content })) }) });
      if (!res.ok || !res.body) throw new Error(res.status === 401 ? "Reconnecte-toi." : "L'assistant n'a pas pu répondre.");
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl); buf = buf.slice(nl + 1);
          if (!line.trim()) continue;
          const s = JSON.parse(line) as Step;
          if (s.t === "step") {
            steps.push({ label: s.ui?.label || s.tool, ok: s.ok });
            setMsgs([...next, { role: "assistant", content: "", steps: [...steps] }]);
            if (s.ui) void play(s.ui);
          } else if (s.t === "text") answer = s.text;
          else if (s.t === "error") answer = `⚠️ ${s.error}`;
        }
      }
      await queue.current;
    } catch (e) { answer = `⚠️ ${(e as Error).message}`; }
    setMsgs([...next, { role: "assistant", content: answer || "C'est fait.", steps }]);
    setBusy(false); setLive(""); setMini(false); setOpen(true);
    router.refresh();
    if (cursor.current) setTimeout(() => { if (cursor.current) cursor.current.style.opacity = "0"; }, 1600);
  };

  return (
    <>
      {/* curseur de l'assistant, visible pendant qu'il travaille */}
      <div ref={cursor} className="cowork-cursor" aria-hidden="true">
        <svg width="26" height="26" viewBox="0 0 24 24"><path d="M3 2l7.5 19 2.4-7.6L20.5 11z" fill="#111" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg>
        <span className="cowork-cursor__tag">{live || "Assistant"}</span>
      </div>

      {!open && (
        <button type="button" onClick={() => setOpen(true)} className="cowork-fab" aria-label="Ouvrir l'assistant">
          <Sparkles size={22} aria-hidden="true" />
        </button>
      )}

      {open && mini && (
        <button type="button" onClick={() => setMini(false)} className="cowork-pill" aria-live="polite">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#6cc59a]" /> {live || "L'assistant travaille…"}
        </button>
      )}

      {open && !mini && (
        <section className="cowork-panel" aria-label="Assistant">
          <header className="flex items-center justify-between gap-2 border-b border-zinc-200 px-4 py-3">
            <div className="flex items-center gap-2"><span className="grid h-7 w-7 place-items-center rounded-full" style={{ background: "var(--ink)", color: "var(--on-ink)" }}><Sparkles size={15} /></span><div><b className="block text-[14px] leading-tight">Assistant</b><span className="text-[11.5px] text-muted">{busy ? live || "Je travaille…" : "Je fais les choses pour toi dans l'app"}</span></div></div>
            <div className="flex items-center gap-1">
              {msgs.length > 0 && !busy && <button type="button" onClick={() => setMsgs([])} className="btn-ghost btn-sm">Effacer</button>}
              <button type="button" onClick={() => setMini(true)} className="ibtn" aria-label="Réduire"><Minus size={16} /></button>
              <button type="button" onClick={() => setOpen(false)} className="ibtn" aria-label="Fermer"><X size={16} /></button>
            </div>
          </header>
          <div ref={box} className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {!msgs.length && (
              <div className="space-y-2.5">
                <p className="text-[13px] text-muted">Salut {firstName} ! Demande-moi ce que tu veux faire, je m&apos;en occupe et tu me vois faire à l&apos;écran.</p>
                <div className="flex flex-wrap gap-1.5">{STARTERS.map((s) => <button key={s} type="button" disabled={!ready} onClick={() => send(s)} className="btn-ghost btn-sm text-left">{s}</button>)}</div>
              </div>
            )}
            {msgs.map((m, i) => m.role === "user"
              ? <div key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md px-3.5 py-2 text-[13.5px]" style={{ background: "var(--ink)", color: "var(--on-ink)" }}>{m.content}</div>
              : <div key={i} className="max-w-[95%] space-y-1.5">
                  {m.steps?.length ? <ul className="space-y-1">{m.steps.map((s, j) => <li key={j} className="flex items-center gap-1.5 text-[12px] text-muted"><span style={{ color: s.ok ? "var(--good)" : "var(--tomato)" }}>{s.ok ? "✓" : "✗"}</span>{s.label}</li>)}</ul> : null}
                  {m.content && <Markdown text={m.content} />}
                </div>)}
            {busy && <div className="flex items-center gap-2 text-[12.5px] text-muted"><span className="inline-block h-2 w-2 animate-pulse rounded-full" style={{ background: "var(--pine)" }} />{live || "Je réfléchis…"}</div>}
          </div>
          <form className="flex gap-2 border-t border-zinc-200 p-2.5" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; send((f.elements.namedItem("q") as HTMLInputElement).value); f.reset(); }}>
            <input name="q" className="input" placeholder={ready ? "Ex : ajoute un prospect, crée une tâche…" : "Ajoute ta clé Claude dans Réglages"} disabled={busy || !ready} autoComplete="off" />
            <button className="btn" disabled={busy || !ready} aria-label="Envoyer"><Send size={15} /></button>
          </form>
        </section>
      )}
    </>
  );
}
