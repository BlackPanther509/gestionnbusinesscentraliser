"use client";
import { useEffect, useRef } from "react";

type Node = { id: string; label: string; state: "ok" | "error" | "idle" | "running"; ring: 0 | 1; detail?: string };
const COLOR = { ok: "#6cc59a", error: "#ff7a59", idle: "#7d807b", running: "#f2c94c" } as const;
const W = 720, H = 520, CX = W / 2, CY = H / 2;
const RINGS = [{ rx: 175, ry: 120, speed: 0.06 }, { rx: 300, ry: 205, speed: -0.035 }];

/**
 * Le « réacteur » de Jarvis : le noyau (état global) et, en orbite, chaque agent IA
 * et chaque connecteur. Les liaisons s'allument et transportent des paquets de données
 * quand l'agent tourne correctement, passent en rouge s'il est en erreur.
 */
export type HudMode = "idle" | "listening" | "thinking" | "speaking";

export function JarvisHud({ nodes, level, alerts, online, mode = "idle" }: { nodes: Node[]; level: "red" | "amber" | "green"; alerts: number; online: string; mode?: HudMode }) {
  const svg = useRef<SVGSVGElement>(null);
  const core = level === "red" ? "#ff7a59" : level === "amber" ? "#f2c94c" : "#6cc59a";

  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const byRing = [nodes.filter((n) => n.ring === 0), nodes.filter((n) => n.ring === 1)];
    const items = nodes.map((n) => {
      const list = byRing[n.ring];
      return {
        n, base: (list.indexOf(n) / Math.max(1, list.length)) * Math.PI * 2 + (n.ring ? 0.3 : 0),
        g: el.querySelector<SVGGElement>(`[data-node="${n.id}"]`), line: el.querySelector<SVGLineElement>(`[data-line="${n.id}"]`), pkt: el.querySelector<SVGCircleElement>(`[data-pkt="${n.id}"]`),
      };
    });
    let raf = 0;
    const t0 = performance.now();
    const frame = (now: number) => {
      const t = reduce ? 0 : (now - t0) / 1000;
      for (const it of items) {
        const r = RINGS[it.n.ring];
        const a = it.base + t * r.speed;
        const x = CX + Math.cos(a) * r.rx, y = CY + Math.sin(a) * r.ry;
        it.g?.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
        it.line?.setAttribute("x2", x.toFixed(1)); it.line?.setAttribute("y2", y.toFixed(1));
        if (it.pkt) {
          const live = it.n.state === "ok" || it.n.state === "running";
          // paquet de données : du noyau vers l'agent (et retour), décalé pour chaque agent
          const p = live ? ((t * 0.45 + it.base) % 1 + 1) % 1 : 0;
          const k = p < 0.5 ? p * 2 : 2 - p * 2;
          it.pkt.setAttribute("cx", (CX + (x - CX) * k).toFixed(1)); it.pkt.setAttribute("cy", (CY + (y - CY) * k).toFixed(1));
          it.pkt.setAttribute("opacity", live ? "1" : "0");
        }
      }
      if (!reduce) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [nodes]);

  return (
    <div className="jarvis-hud relative overflow-hidden rounded-[26px]" data-mode={mode}>
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`Jarvis : ${alerts} alertes, ${online}`}>
        <defs>
          <radialGradient id="jh-bg" cx="50%" cy="50%" r="70%"><stop offset="0%" stopColor="#14302a" /><stop offset="60%" stopColor="#0c1614" /><stop offset="100%" stopColor="#070b0a" /></radialGradient>
          <radialGradient id="jh-core" cx="50%" cy="45%" r="60%"><stop offset="0%" stopColor="#ffffff" stopOpacity=".95" /><stop offset="35%" stopColor={core} stopOpacity=".95" /><stop offset="100%" stopColor={core} stopOpacity=".15" /></radialGradient>
          <filter id="jh-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          <pattern id="jh-grid" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" fill="none" stroke="#6cc59a" strokeOpacity=".07" /></pattern>
        </defs>
        <rect width={W} height={H} fill="url(#jh-bg)" />
        <rect width={W} height={H} fill="url(#jh-grid)" />
        {RINGS.map((r, i) => <ellipse key={i} cx={CX} cy={CY} rx={r.rx} ry={r.ry} fill="none" stroke="#6cc59a" strokeOpacity=".16" strokeDasharray="2 7" />)}
        <defs>
          <linearGradient id="jh-sweep" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#6cc59a" stopOpacity="0" /><stop offset="100%" stopColor="#6cc59a" stopOpacity=".22" /></linearGradient>
        </defs>
        <g className="jh-radar" style={{ transformOrigin: `${CX}px ${CY}px` }}>
          <path d={`M${CX} ${CY} L${CX + 320} ${CY - 60} A325 325 0 0 1 ${CX + 325} ${CY} Z`} fill="url(#jh-sweep)" />
        </g>
        <g className="jh-waves" style={{ transformOrigin: `${CX}px ${CY}px` }}>
          {[0, 1, 2].map((i) => <circle key={i} cx={CX} cy={CY} r={60} fill="none" stroke="#5ee7ff" strokeWidth="1.5" className="jh-wave" style={{ animationDelay: `${i * 0.45}s`, transformOrigin: `${CX}px ${CY}px` }} />)}
        </g>
        <g className="jh-spin" style={{ transformOrigin: `${CX}px ${CY}px` }}>
          <circle cx={CX} cy={CY} r={92} fill="none" stroke={core} strokeOpacity=".5" strokeWidth="2" strokeDasharray="60 22 6 22" />
        </g>
        <g className="jh-spin-rev" style={{ transformOrigin: `${CX}px ${CY}px` }}>
          <circle cx={CX} cy={CY} r={74} fill="none" stroke="#9fe0c0" strokeOpacity=".35" strokeWidth="1" strokeDasharray="3 5" />
          {Array.from({ length: 36 }).map((_, i) => { const a = (i / 36) * Math.PI * 2; return <line key={i} x1={CX + Math.cos(a) * 100} y1={CY + Math.sin(a) * 100} x2={CX + Math.cos(a) * (i % 3 ? 104 : 110)} y2={CY + Math.sin(a) * (i % 3 ? 104 : 110)} stroke="#6cc59a" strokeOpacity=".45" />; })}
        </g>
        {nodes.map((n) => <line key={n.id} data-line={n.id} x1={CX} y1={CY} x2={CX} y2={CY} stroke={COLOR[n.state]} strokeOpacity={n.state === "idle" ? 0.18 : 0.45} strokeWidth={n.state === "error" ? 1.6 : 1} strokeDasharray={n.state === "idle" ? "3 6" : undefined} />)}
        {nodes.map((n) => <circle key={n.id} data-pkt={n.id} r={3} fill={COLOR[n.state]} filter="url(#jh-glow)" opacity={0} cx={CX} cy={CY} />)}
        <g className="jh-pulse" style={{ transformOrigin: `${CX}px ${CY}px` }}>
          <circle cx={CX} cy={CY} r={56} fill="url(#jh-core)" filter="url(#jh-glow)" />
        </g>
        <circle cx={CX} cy={CY} r={56} fill="#5ee7ff" className="jh-listen" filter="url(#jh-glow)" />
        {mode === "idle" ? (<>
          <text x={CX} y={CY + 2} textAnchor="middle" fill="#0b1210" fontSize="34" fontWeight="700" style={{ fontVariantNumeric: "tabular-nums" }}>{alerts}</text>
          <text x={CX} y={CY + 22} textAnchor="middle" fill="#0b1210" fontSize="9.5" fontWeight="700" letterSpacing="2">ALERTES</text>
        </>) : (
          <text x={CX} y={CY + 5} textAnchor="middle" fill="#04161a" fontSize="12" fontWeight="800" letterSpacing="2.5">{{ listening: "J'ÉCOUTE", thinking: "ANALYSE…", speaking: "JARVIS" }[mode]}</text>
        )}
        {nodes.map((n) => (
          <g key={n.id} data-node={n.id} transform={`translate(${CX} ${CY})`}>
            <title>{`${n.label} — ${n.detail || n.state}`}</title>
            {n.state !== "idle" && <circle r={15} fill={COLOR[n.state]} opacity=".18" className={n.state === "error" ? "jh-blink" : "jh-breathe"} />}
            <circle r={8} fill="#0c1614" stroke={COLOR[n.state]} strokeWidth="2" />
            <circle r={3} fill={COLOR[n.state]} />
            <text y={-15} textAnchor="middle" fill="#e8f3ee" fontSize="11" fontWeight="600" style={{ paintOrder: "stroke", stroke: "#070b0a", strokeWidth: 3 }}>{n.label}</text>
          </g>
        ))}
        <text x={18} y={26} fill="#9fe0c0" fontSize="10.5" fontWeight="700" letterSpacing="2.5">J.A.R.V.I.S · SYSTÈMES</text>
        <text x={18} y={42} fill="#7d807b" fontSize="10" letterSpacing="1">{online}</text>
        <g transform={`translate(${W - 18} 26)`}>
          {(["ok", "running", "error", "idle"] as const).map((k, i) => (
            <g key={k} transform={`translate(0 ${i * 15})`}><circle cx={-8} cy={-3.5} r={3.5} fill={COLOR[k]} /><text x={-16} y={0} textAnchor="end" fill="#a3a6a0" fontSize="10">{{ ok: "actif", running: "en cours", error: "en erreur", idle: "en veille" }[k]}</text></g>
          ))}
        </g>
      </svg>
    </div>
  );
}
