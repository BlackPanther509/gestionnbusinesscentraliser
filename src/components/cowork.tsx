"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Sparkles, X, Send, Minus, Mic, Volume2, VolumeX } from "lucide-react";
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
type P = { x: number; y: number };
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
type Rec = { lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void; abort: () => void; onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };
const recCtor = () => { if (typeof window === "undefined") return null; const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }; return w.SpeechRecognition || w.webkitSpeechRecognition || null; };
/** Texte lisible à voix haute : sans markdown ni liens. */
const speakable = (t: string) => t.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/https?:\/\/\S+/g, "").replace(/[*_`#>|]/g, "").replace(/⚠️/g, "Attention :").replace(/\s+/g, " ").trim();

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
  const pos = useRef<P>({ x: -100, y: -100 });
  const anim = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const rec = useRef<Rec | null>(null);
  const [listening, setListening] = useState(false);
  const [canTalk, setCanTalk] = useState(false);
  const [voiceReply, setVoiceReply] = useState(true);
  const byVoice = useRef(false);
  useEffect(() => {
    const t = setTimeout(() => { setCanTalk(!!recCtor()); try { setVoiceReply(localStorage.getItem("cowork:voice") !== "0"); } catch { /* indisponible */ } }, 0);
    return () => { clearTimeout(t); cancelAnimationFrame(anim.current); rec.current?.abort(); };
  }, []);
  useEffect(() => { path.current = pathname; }, [pathname]);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" }); }, [msgs, live]);
  useEffect(() => { try { const s = sessionStorage.getItem("cowork:msgs"); if (s) setTimeout(() => setMsgs(JSON.parse(s)), 0); } catch { /* indisponible */ } }, []);
  useEffect(() => { try { sessionStorage.setItem("cowork:msgs", JSON.stringify(msgs.slice(-20))); } catch { /* indisponible */ } }, [msgs]);

  const place = (p: P) => { pos.current = p; if (cursor.current) cursor.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`; };

  /**
   * Glisse le curseur vers une cible, en courbe douce (comme une vraie main), à 60 images/s.
   * La cible est relue à chaque image : si la page défile pendant le trajet, le curseur suit l'élément.
   */
  const glide = (to: () => P, ms?: number) => new Promise<void>((done) => {
    cancelAnimationFrame(anim.current);
    const c = cursor.current;
    if (!c) return done();
    c.style.opacity = "1";
    const from = { ...pos.current };
    const first = to();
    const dist = Math.hypot(first.x - from.x, first.y - from.y);
    if (dist < 2) { place(first); return done(); }
    const dur = ms ?? Math.min(1050, Math.max(420, 300 + dist * 0.75));
    const bend = Math.min(90, dist * 0.18) * (first.x < from.x ? 1 : -1);
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / dur), e = easeInOut(t), end = to();
      const dx = end.x - from.x, dy = end.y - from.y, len = Math.hypot(dx, dy) || 1;
      const cx = (from.x + end.x) / 2 - (dy / len) * bend, cy = (from.y + end.y) / 2 + (dx / len) * bend;
      const u = 1 - e;
      place({ x: u * u * from.x + 2 * u * e * cx + e * e * end.x, y: u * u * from.y + 2 * u * e * cy + e * e * end.y });
      if (t < 1) anim.current = requestAnimationFrame(step); else done();
    };
    anim.current = requestAnimationFrame(step);
  });
  /** Petit flottement pendant que l'assistant réfléchit, pour qu'il ne paraisse jamais figé. */
  const hover = () => {
    cancelAnimationFrame(anim.current);
    const base = { ...pos.current }, t0 = performance.now();
    const step = (now: number) => {
      const k = (now - t0) / 1000, ramp = Math.min(1, k * 2);
      place({ x: base.x + Math.sin(k * 2.1) * 7 * ramp, y: base.y + Math.sin(k * 3.3) * 4 * ramp });
      anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  };
  const click = async () => {
    const c = cursor.current;
    if (!c) return;
    c.dataset.click = "1"; await sleep(300); delete c.dataset.click; await sleep(80);
  };
  const pointOf = (el: Element, vw: number, vh: number): P => {
    const r = el.getBoundingClientRect();
    return { x: Math.max(8, Math.min(vw - 30, r.left + Math.min(r.width / 2, 60))), y: Math.max(8, Math.min(vh - 30, r.top + Math.min(r.height / 2, 24))) };
  };
  const visible = (el: Element | null) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth; };

  /** Joue une action à l'écran : ouvre la page, trouve l'élément, y amène le curseur, le met en évidence. */
  const play = (ui: Ui) => {
    queue.current = queue.current.then(async () => {
      setLive(ui.label);
      const vw = window.innerWidth, vh = window.innerHeight;
      const small = vw < 640;
      if (small) setMini(true); // sur téléphone, le chat se replie pour laisser voir l'action
      const dest = ui.path.split("#")[0];
      if (path.current !== dest) {
        // le curseur va cliquer le lien du menu s'il est visible, sinon le haut de l'écran
        const link = [...document.querySelectorAll(`a[href="${dest}"]`)].find(visible);
        await glide(link ? () => pointOf(link, vw, vh) : () => ({ x: small ? vw / 2 : 150, y: small ? 70 : 190 }));
        await click();
        router.push(ui.path);
        hover();
        for (let i = 0; i < 50 && path.current !== dest; i++) await sleep(80);
      }
      router.refresh();
      let el: Element | null = null;
      for (let i = 0; i < 30 && ui.target; i++) { el = document.querySelector(ui.target); if (el) break; if (i === 0) hover(); await sleep(150); if (i === 10) router.refresh(); }
      if (el) {
        const target = el;
        target.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
        await glide(() => pointOf(target, vw, vh));
        await glide(() => pointOf(target, vw, vh), 160); // se recale si le défilement a fini après
        await click();
        target.classList.add("cowork-flash");
        setTimeout(() => target.classList.remove("cowork-flash"), 2200);
      } else {
        await glide(() => ({ x: vw / 2, y: Math.min(vh / 3, 260) }));
        await click();
      }
      hover();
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
    if (c) { place({ x: window.innerWidth - 60, y: window.innerHeight - 140 }); c.style.opacity = "1"; hover(); }
    const spoken = byVoice.current; byVoice.current = false;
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
    const final = answer || "C'est fait.";
    setMsgs([...next, { role: "assistant", content: final, steps }]);
    if (spoken && voiceReply && "speechSynthesis" in window) {
      const u = new SpeechSynthesisUtterance(speakable(final).slice(0, 600));
      u.lang = "fr-FR"; u.rate = 1.05;
      const fr = speechSynthesis.getVoices().find((v) => v.lang.startsWith("fr"));
      if (fr) u.voice = fr;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    }
    setBusy(false); setLive(""); setMini(false); setOpen(true);
    router.refresh();
    setTimeout(() => { cancelAnimationFrame(anim.current); if (cursor.current) cursor.current.style.opacity = "0"; }, 1600);
  };

  /** Commande vocale : on touche le micro, on parle, la demande part toute seule à la fin de la phrase. */
  const talk = () => {
    if (listening) { rec.current?.stop(); return; }
    const Ctor = recCtor();
    if (!Ctor || busy) return;
    if ("speechSynthesis" in window) { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance("")); } // débloque la voix sur iPhone
    const r = new Ctor();
    r.lang = "fr-FR"; r.interimResults = true; r.continuous = false;
    let text = "";
    r.onresult = (e) => {
      let interim = ""; text = "";
      for (let i = 0; i < e.results.length; i++) { const res = e.results[i]; if (res.isFinal) text += res[0].transcript; else interim += res[0].transcript; }
      if (input.current) input.current.value = (text + interim).trim();
    };
    r.onerror = (e) => { if (e.error === "not-allowed" || e.error === "service-not-allowed") setLive("Micro refusé : autorise-le dans les réglages du navigateur."); };
    r.onend = () => {
      setListening(false); rec.current = null;
      const q = (text || input.current?.value || "").trim();
      if (q) { if (input.current) input.current.value = ""; byVoice.current = true; void send(q); }
    };
    rec.current = r; setListening(true);
    try { r.start(); } catch { setListening(false); }
  };
  const toggleVoice = () => { setVoiceReply((v) => { try { localStorage.setItem("cowork:voice", v ? "0" : "1"); } catch { /* indisponible */ } if (v) speechSynthesis?.cancel(); return !v; }); };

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
              {canTalk && <button type="button" onClick={toggleVoice} className="ibtn" aria-label={voiceReply ? "Couper les réponses à voix haute" : "Réponses à voix haute"} title={voiceReply ? "Réponses lues à voix haute" : "Réponses silencieuses"}>{voiceReply ? <Volume2 size={16} /> : <VolumeX size={16} />}</button>}
              <button type="button" onClick={() => setMini(true)} className="ibtn" aria-label="Réduire"><Minus size={16} /></button>
              <button type="button" onClick={() => setOpen(false)} className="ibtn" aria-label="Fermer"><X size={16} /></button>
            </div>
          </header>
          <div ref={box} className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {!msgs.length && (
              <div className="space-y-2.5">
                <p className="text-[13px] text-muted">Salut {firstName} ! Demande-moi ce que tu veux faire, je m&apos;en occupe et tu me vois faire à l&apos;écran.{canTalk && <> Touche le 🎙️ pour me parler.</>}</p>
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
            {canTalk && <button type="button" onClick={talk} disabled={!ready || (busy && !listening)} data-on={listening ? "" : undefined} className="cowork-mic ibtn shrink-0" aria-label={listening ? "Arrêter l'écoute" : "Parler à l'assistant"} title="Parler"><Mic size={16} /></button>}
            <input ref={input} name="q" className="input" placeholder={!ready ? "Ajoute ta clé Claude dans Réglages" : listening ? "Je t'écoute…" : "Ex : ajoute un prospect, crée une tâche…"} disabled={busy || !ready} autoComplete="off" />
            <button className="btn" disabled={busy || !ready} aria-label="Envoyer"><Send size={15} /></button>
          </form>
        </section>
      )}
    </>
  );
}
