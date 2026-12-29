"use client";
import { useEffect, useRef, useState } from "react";

import { createOna, ONA_STATE, type OnaMode, type OnaNode } from "./orb";

type Node = OnaNode;
export type HudMode = OnaMode;

const STATE = ONA_STATE;
const STATE_LABEL = { ok: "actif", running: "en cours", error: "en erreur", idle: "en veille" } as const;
const LEVEL = { green: { c: "#6ee7b7", t: "NOMINAL" }, amber: { c: "#ffd166", t: "VIGILANCE" }, red: { c: "#ff5d47", t: "CRITIQUE" } } as const;
const MODE_TEXT: Record<HudMode, string> = { idle: "EN VEILLE", listening: "J'ÉCOUTE", thinking: "ANALYSE", speaking: "RÉPONSE" };

/**
 * Le noyau d'Ona à l'écran : le canvas animé par le moteur (orb.ts) et, par-dessus,
 * les lectures en texte (état, alertes, satellite visé).
 */
export function OnaHud({ nodes, level, alerts, online, mode = "idle" }: { nodes: Node[]; level: "red" | "amber" | "green"; alerts: number; online: string; mode?: HudMode }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const focusEl = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof createOna> | null>(null);
  const nodesRef = useRef(nodes);
  useEffect(() => { nodesRef.current = nodes; engine.current?.setNodes(nodes); engine.current?.setMode(mode); });

  useEffect(() => {
    const box = wrap.current, cv = canvas.current;
    if (!box || !cv) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const css = getComputedStyle(box);
    const ona = createOna(cv, { main: css.getPropertyValue("--ona").trim() || "#38bdf8", hot: css.getPropertyValue("--ona-hot").trim() || "#c9f1ff", reduce });
    engine.current = ona; ona.setNodes(nodesRef.current);
    const resize = () => { const r = box.getBoundingClientRect(); ona.resize(r.width, r.height, window.devicePixelRatio || 1); if (reduce) { ona.step(3); ona.draw(); } };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(box);
    const onMove = (e: PointerEvent) => { const r = box.getBoundingClientRect(); ona.pointer(e.clientX - r.left, e.clientY - r.top); };
    const onLeave = () => ona.pointer(null);
    box.addEventListener("pointermove", onMove); box.addEventListener("pointerleave", onLeave);
    let visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(box);

    let raf = 0, last = performance.now(), shown = "";
    const frame = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
      if (visible && !document.hidden) {
        ona.step(dt); ona.draw();
        if (ona.focus !== shown && focusEl.current) { // lecture du satellite visé
          shown = ona.focus;
          const n = nodesRef.current.find((x) => x.id === shown);
          focusEl.current.textContent = n ? `${n.ring ? "Connecteur" : "Agent"} · ${n.label} — ${n.detail || STATE_LABEL[n.state]}` : "";
          focusEl.current.style.color = n ? STATE[n.state] : "";
        }
      }
      raf = requestAnimationFrame(frame);
    };
    if (!reduce) raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); box.removeEventListener("pointermove", onMove); box.removeEventListener("pointerleave", onLeave); engine.current = null; };
  }, []);

  const lv = LEVEL[level];
  return (
    <div ref={wrap} className="ona-hud" data-mode={mode} role="img" aria-label={`Ona : ${alerts} alertes, ${online}`}>
      <canvas ref={canvas} className="ona-hud__canvas" aria-hidden="true" />
      <i className="ona-hud__scan" aria-hidden="true" />
      <i className="ona-corner ona-corner--tl" aria-hidden="true" /><i className="ona-corner ona-corner--tr" aria-hidden="true" />
      <i className="ona-corner ona-corner--bl" aria-hidden="true" /><i className="ona-corner ona-corner--br" aria-hidden="true" />
      <div className="ona-hud__tl" aria-hidden="true">
        <b>O.N.A · SYSTÈMES</b>
        <span>{online}</span>
      </div>
      <div className="ona-hud__tr" aria-hidden="true">
        {(["ok", "running", "error", "idle"] as const).map((k) => <span key={k}><i style={{ background: STATE[k], boxShadow: k === "idle" ? undefined : `0 0 10px ${STATE[k]}` }} />{STATE_LABEL[k]}</span>)}
      </div>
      <div className="ona-hud__bl" aria-hidden="true">
        <span>ÉTAT</span>
        <b key={mode} className="ona-type">{MODE_TEXT[mode]}</b>
        <em style={{ color: lv.c }}><i style={{ background: lv.c, boxShadow: `0 0 10px ${lv.c}` }} />{lv.t}</em>
      </div>
      <div className="ona-hud__br" aria-hidden="true">
        <b style={{ color: alerts ? lv.c : undefined }}>{String(alerts).padStart(2, "0")}</b>
        <span>ALERTE{alerts > 1 ? "S" : ""}</span>
      </div>
      <div ref={focusEl} className="ona-hud__focus" aria-hidden="true" />
    </div>
  );
}

/** Horloge en direct de la salle de commande (heure locale, à la seconde). */
export function OnaClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const first = setTimeout(tick, 0), id = setInterval(tick, 1000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, []);
  const p = (n: number) => String(n).padStart(2, "0");
  return (
    <span className="ona-live">
      <i aria-hidden="true" /> EN DIRECT
      <b suppressHydrationWarning>{now ? `${p(now.getHours())}:${p(now.getMinutes())}:${p(now.getSeconds())}` : "--:--:--"}</b>
    </span>
  );
}

/** Un chiffre qui monte jusqu'à sa valeur à l'affichage. */
export function OnaCount({ value, format = "int" }: { value: number; format?: "int" | "eur" }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { const id = setTimeout(() => setV(value), 0); return () => clearTimeout(id); }
    let raf = 0;
    const t0 = performance.now(), from = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 900), e = 1 - Math.pow(1 - k, 3);
      setV(from + (value - from) * e);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  const n = Math.round(v);
  return <>{format === "eur" ? new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n) : new Intl.NumberFormat("fr-FR").format(n)}</>;
}
