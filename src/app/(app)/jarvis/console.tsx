"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Mic, MicOff, Volume2, VolumeX, Send, RotateCcw } from "lucide-react";
import { askJarvis } from "@/app/actions/savoir";
import { Markdown } from "@/components/ui";
import { JarvisHud, type HudMode } from "./hud";

type Node = Parameters<typeof JarvisHud>[0]["nodes"][number];
type M = { role: "user" | "assistant"; content: string; used?: string[] };

const TOOL_LABEL: Record<string, string> = {
  diagnostic: "diagnostic", kpis: "chiffres clés", acquisition: "rentabilité & ads", pipeline: "pipeline", chercher_leads: "prospects", equipe: "équipe",
  rendez_vous: "rendez-vous", clients: "clients", finance: "finance", base_de_connaissances: "formation & savoir", agents: "agents",
};
const STARTERS = [
  "Fais le point : qu'est-ce que je dois régler en priorité aujourd'hui ?",
  "Mes pubs sont-elles rentables ? Quelles créas couper, lesquelles pousser ?",
  "Quels prospects attendent une réponse et qui doit s'en occuper ?",
  "Où est-ce que je perds le plus de prospects ?",
  "Quels clients risquent de ne pas renouveler ?",
];

type Rec = { lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void; abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };

/** Texte lisible à voix haute : sans markdown, sans liens, sans emojis. */
function speakable(md: string) {
  return md.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*_`#>]/g, "").replace(/^\s*[-•]\s*/gm, "").replace(/\p{Extended_Pictographic}/gu, "").replace(/\n{2,}/g, ". ").replace(/\n/g, ", ").replace(/\s+/g, " ").trim();
}

export function JarvisConsole({ nodes, level, alerts, online, ready }: { nodes: Node[]; level: "red" | "amber" | "green"; alerts: number; online: string; ready: boolean }) {
  const router = useRouter();
  const [msgs, setMsgs] = useState<M[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [interim, setInterim] = useState("");
  const [voiceOn, setVoiceOn] = useState(true);
  const [handsFree, setHandsFree] = useState(false);
  const [supported, setSupported] = useState({ stt: false, tts: false });
  const rec = useRef<Rec | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const msgsRef = useRef<M[]>([]);
  const sendRef = useRef<(t: string, byVoice?: boolean) => void>(() => {});
  const listenRef = useRef<() => void>(() => {});
  useEffect(() => { msgsRef.current = msgs; }, [msgs]);

  const mode: HudMode = listening ? "listening" : pending ? "thinking" : speaking ? "speaking" : "idle";

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const t = setTimeout(() => setSupported({ stt: !!(w.SpeechRecognition || w.webkitSpeechRecognition), tts: "speechSynthesis" in window }), 0);
    try { const v = localStorage.getItem("jarvis:voice"); if (v === "off") setTimeout(() => setVoiceOn(false), 0); } catch { /* stockage indisponible */ }
    return () => { clearTimeout(t); window.speechSynthesis?.cancel(); rec.current?.abort(); };
  }, []);

  // données en direct : la console se met à jour toute seule (sauf pendant que tu parles ou qu'il réfléchit)
  useEffect(() => {
    const id = setInterval(() => { if (!document.hidden && mode === "idle" && document.activeElement !== input.current) router.refresh(); }, 12000);
    return () => clearInterval(id);
  }, [router, mode]);

  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" }); }, [msgs, pending, interim]);

  function listen() {
    const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) { setErr("La dictée vocale n'est pas disponible sur ce navigateur : utilise Chrome, Edge ou Safari."); return; }
    window.speechSynthesis?.cancel(); setSpeaking(false);
    const r = new Ctor();
    r.lang = "fr-FR"; r.interimResults = true; r.continuous = false;
    let finalText = "";
    r.onresult = (e) => {
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText += res[0].transcript; else live += res[0].transcript;
      }
      setInterim((finalText + " " + live).trim());
    };
    r.onerror = (e) => { if (e.error === "not-allowed") setErr("Autorise le micro pour parler à Jarvis (icône cadenas de la barre d'adresse)."); };
    r.onend = () => {
      setListening(false); setInterim("");
      const t = finalText.trim();
      if (t) sendRef.current(t, true);
    };
    rec.current = r;
    setErr(null); setListening(true);
    try { r.start(); } catch { setListening(false); }
  }

  function speak(text: string, thenListen: boolean) {
    if (!("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(speakable(text).slice(0, 1800));
    u.lang = "fr-FR"; u.rate = 1.04; u.pitch = 0.95;
    const voices = synth.getVoices().filter((v) => v.lang.startsWith("fr"));
    u.voice = voices.find((v) => /Thomas|Daniel|Google français|Paul|Henri|Amélie|Audrey/i.test(v.name)) || voices[0] || null;
    u.onstart = () => setSpeaking(true);
    u.onend = () => { setSpeaking(false); if (thenListen) setTimeout(() => listenRef.current(), 350); };
    u.onerror = () => setSpeaking(false);
    synth.speak(u);
  }

  function send(text: string, byVoice = false) {
    if (!text.trim() || pending) return;
    const next = [...msgsRef.current, { role: "user" as const, content: text.trim() }];
    setMsgs(next); setErr(null);
    start(async () => {
      const r = await askJarvis(next.map(({ role, content }) => ({ role, content })));
      if (r.ok) {
        setMsgs([...next, { role: "assistant", content: r.text, used: r.used }]);
        if (voiceOn && (byVoice || handsFree)) speak(r.text, handsFree);
      } else setErr(r.error);
    });
  }
  useEffect(() => { sendRef.current = send; listenRef.current = listen; });

  const toggleVoice = () => {
    const v = !voiceOn; setVoiceOn(v);
    if (!v) { window.speechSynthesis?.cancel(); setSpeaking(false); }
    try { localStorage.setItem("jarvis:voice", v ? "on" : "off"); } catch { /* stockage indisponible */ }
  };

  return (
    <div className="grid gap-4 xl:grid-cols-5">
      <div className="xl:col-span-3">
        <JarvisHud nodes={nodes} level={level} alerts={alerts} online={online} mode={mode} />
      </div>

      <section className="jv-panel flex h-[600px] flex-col xl:col-span-2 xl:h-auto xl:min-h-[520px]">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-5 py-3.5">
          <div>
            <div className="jv-title">Canal vocal · Jarvis</div>
            <div className="jv-muted text-[12px]">{listening ? "Je t'écoute…" : pending ? "J'analyse tes données en direct…" : speaking ? "Je te réponds…" : ready ? "Prêt. Parle ou écris." : "Clé Claude manquante"}</div>
          </div>
          <div className="flex items-center gap-1.5">
            {supported.tts && <button type="button" onClick={toggleVoice} className="jv-chip !px-2.5" title={voiceOn ? "Couper la voix de Jarvis" : "Activer la voix de Jarvis"} aria-label="Voix de Jarvis">{voiceOn ? <Volume2 size={15} /> : <VolumeX size={15} />}</button>}
            {supported.stt && <button type="button" onClick={() => setHandsFree((h) => !h)} className="jv-chip" style={handsFree ? { background: "rgba(94,231,255,.15)", borderColor: "#5ee7ff" } : undefined} title="Conversation mains libres : Jarvis répond à voix haute puis t'écoute à nouveau">Mains libres {handsFree ? "ON" : "OFF"}</button>}
            {msgs.length > 0 && <button type="button" onClick={() => { setMsgs([]); setErr(null); window.speechSynthesis?.cancel(); }} className="jv-chip !px-2.5" title="Nouvelle conversation" aria-label="Nouvelle conversation"><RotateCcw size={14} /></button>}
          </div>
        </div>

        <div ref={box} className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {!msgs.length && (
            <div className="space-y-3">
              <p className="jv-muted text-[13px]">Je lis en direct tes leads, ton pipeline, tes RDV, tes pubs, tes clients, ta trésorerie et ta formation. Appuie sur le micro et parle-moi, ou choisis :</p>
              <div className="flex flex-wrap gap-2">{STARTERS.map((s) => <button key={s} type="button" disabled={!ready} onClick={() => send(s)} className="jv-chip">{s}</button>)}</div>
            </div>
          )}
          {msgs.map((m, i) => m.role === "user"
            ? <div key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md px-4 py-2.5 text-[13.5px]" style={{ background: "rgba(94,231,255,.12)", border: "1px solid rgba(94,231,255,.3)" }}>{m.content}</div>
            : <div key={i} className="max-w-[95%]">
                {m.used?.length ? <div className="mb-1.5 flex flex-wrap gap-1.5">{m.used.map((u) => <span key={u} className="rounded-full px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider" style={{ background: "rgba(108,197,154,.12)", color: "#9fe0c0" }}>{TOOL_LABEL[u] || u}</span>)}</div> : null}
                <div className="md-answer text-[13.5px] leading-relaxed text-[#e8f3ee]"><Markdown text={m.content} /></div>
                {supported.tts && <button type="button" onClick={() => speak(m.content, false)} className="jv-muted mt-1 inline-flex items-center gap-1 text-[11.5px] hover:text-white"><Volume2 size={12} /> Écouter</button>}
              </div>)}
          {interim && <div className="ml-auto w-fit max-w-[85%] rounded-2xl px-4 py-2.5 text-[13.5px] italic opacity-70" style={{ border: "1px dashed rgba(94,231,255,.5)" }}>{interim}</div>}
          {pending && <div className="jv-muted flex items-center gap-2 text-[13px]"><span className="inline-block h-2 w-2 animate-pulse rounded-full bg-[#6cc59a]" />Analyse des données…</div>}
          {err && <div className="rounded-xl px-3 py-2 text-[13px]" style={{ background: "rgba(255,122,89,.12)", color: "#ffb4a0" }}>{err}</div>}
        </div>

        <form className="flex items-center gap-2 border-t border-white/10 p-3" onSubmit={(e) => { e.preventDefault(); const v = input.current?.value || ""; if (input.current) input.current.value = ""; send(v); }}>
          {supported.stt && (
            <button type="button" className="jv-mic" data-on={listening} disabled={!ready || pending} onClick={() => (listening ? rec.current?.stop() : listen())} aria-label={listening ? "Arrêter l'écoute" : "Parler à Jarvis"} title={listening ? "Arrêter" : "Parler à Jarvis"}>
              {listening ? <MicOff size={22} /> : <Mic size={22} />}
            </button>
          )}
          <input ref={input} className="jv-input" placeholder={ready ? "Écris ta question à Jarvis…" : "Ajoute ta clé Claude dans Réglages → Intégrations"} disabled={pending || !ready} autoComplete="off" />
          <button className="jv-btn inline-flex items-center gap-1.5" disabled={pending || !ready} aria-label="Envoyer"><Send size={15} /></button>
        </form>
      </section>
    </div>
  );
}
