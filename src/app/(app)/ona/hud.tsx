"use client";
import { useEffect, useRef, useState } from "react";

type Node = { id: string; label: string; state: "ok" | "error" | "idle" | "running"; ring: 0 | 1; detail?: string };
export type HudMode = "idle" | "listening" | "thinking" | "speaking";

const STATE = { ok: "#6ee7b7", error: "#ff5d47", idle: "#7b7f86", running: "#ffd166" } as const;
const STATE_LABEL = { ok: "actif", running: "en cours", error: "en erreur", idle: "en veille" } as const;
const LEVEL = { green: { c: "#6ee7b7", t: "NOMINAL" }, amber: { c: "#ffd166", t: "VIGILANCE" }, red: { c: "#ff5d47", t: "CRITIQUE" } } as const;
const MODE_TEXT: Record<HudMode, string> = { idle: "EN VEILLE", listening: "J'ÉCOUTE", thinking: "ANALYSE", speaking: "RÉPONSE" };
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
const TAU = Math.PI * 2;

/** Points répartis régulièrement sur une sphère (spirale de Fibonacci). */
function sphere(n: number) {
  const pts: [number, number, number][] = [];
  const g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), a = i * g;
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  return pts;
}
const hex = (h: string, a: number) => {
  const n = parseInt(h.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

/**
 * Le noyau d'Ona : une sphère de particules en 3D qui tourne, respire et réagit
 * (écoute, analyse, réponse). Autour, deux orbites portent chaque agent IA et
 * chaque connecteur ; des paquets de données circulent entre le noyau et ceux
 * qui fonctionnent. Tout est dessiné sur un canvas, sans bibliothèque.
 */
export function OnaHud({ nodes, level, alerts, online, mode = "idle" }: { nodes: Node[]; level: "red" | "amber" | "green"; alerts: number; online: string; mode?: HudMode }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const focusEl = useRef<HTMLDivElement>(null);
  const modeRef = useRef(mode);
  const nodesRef = useRef(nodes);
  const levelRef = useRef(level);
  useEffect(() => { modeRef.current = mode; nodesRef.current = nodes; levelRef.current = level; });

  useEffect(() => {
    const box = wrap.current, cv = canvas.current;
    if (!box || !cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const brand = getComputedStyle(box).getPropertyValue("--ona").trim() || "#e8401c";
    const hot = getComputedStyle(box).getPropertyValue("--ona-hot").trim() || "#ffb39c";
    const ice = "#a8ecff";
    let w = 0, h = 0, dpr = 1;
    const small = () => w < 560;
    const PTS = sphere(small() ? 520 : 760);
    const resize = () => {
      const r = box.getBoundingClientRect();
      w = r.width; h = r.height; dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(box);

    // survol : le nœud le plus proche du curseur prend le focus
    const pos = new Map<string, { x: number; y: number }>();
    let hover: string | null = null;
    const onMove = (e: PointerEvent) => {
      const r = box.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      let best: string | null = null, bd = 30 * 30;
      pos.forEach((p, id) => { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = id; } });
      hover = best;
    };
    const onLeave = () => { hover = null; };
    box.addEventListener("pointermove", onMove); box.addEventListener("pointerleave", onLeave);

    let visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(box);

    let raf = 0, last = performance.now(), t = 0, rot = 0;
    let amp = 0.03, spin = 0.22, twist = 0, spec = 0, cool = 0;
    let shownFocus = "";

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!visible && !reduce) { raf = requestAnimationFrame(draw); return; }
      t += dt;
      const m = modeRef.current, list = nodesRef.current, lv = LEVEL[levelRef.current];
      // cibles selon l'état, rejointes en douceur
      const k = 1 - Math.pow(0.001, dt);
      amp += (({ idle: 0.035, listening: 0.16, thinking: 0.07, speaking: 0.11 }[m]) - amp) * k;
      spin += (({ idle: 0.22, listening: 0.35, thinking: 1.5, speaking: 0.5 }[m]) - spin) * k;
      twist += ((m === "thinking" ? 1 : 0) - twist) * k;
      spec += ((m === "listening" || m === "speaking" ? 1 : 0) - spec) * k;
      cool += ((m === "listening" ? 1 : 0) - cool) * k;
      rot += spin * dt;
      const boot = reduce ? 1 : 1 - Math.pow(1 - Math.min(1, t / 1.5), 3);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h * (small() ? 0.46 : 0.5);
      const R = Math.min(h * 0.215, w * 0.18) * (0.6 + 0.4 * boot);
      const voice = m === "speaking" ? 0.55 + 0.45 * Math.sin(t * 7.3) * Math.sin(t * 2.1) : m === "listening" ? 0.6 + 0.4 * Math.sin(t * 11) * Math.sin(t * 3.7) : 0;

      // halo
      ctx.globalCompositeOperation = "lighter";
      const halo = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 3.1);
      halo.addColorStop(0, hex(brand, 0.34 + 0.1 * voice)); halo.addColorStop(0.45, hex(brand, 0.09)); halo.addColorStop(1, hex(brand, 0));
      ctx.fillStyle = halo; ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "source-over";

      // orbites
      const rings = [
        { rx: Math.min(R * 2.2, w / 2 - (small() ? 58 : 110)), sq: 0.4, phi: -0.16, speed: 0.07 },
        { rx: Math.min(R * 3.35, w / 2 - (small() ? 22 : 48)), sq: 0.44, phi: 0.12, speed: -0.045 },
      ];
      rings.forEach((r, i) => {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(r.phi);
        ctx.setLineDash([2, 7]); ctx.lineWidth = 1; ctx.strokeStyle = "rgba(255,255,255,.16)";
        ctx.beginPath(); ctx.ellipse(0, 0, r.rx * boot, r.rx * r.sq * boot, 0, 0, TAU); ctx.stroke();
        // segment lumineux qui parcourt l'orbite
        ctx.setLineDash([]); ctx.lineWidth = 1.6; ctx.strokeStyle = hex(brand, 0.75);
        const a0 = t * (i ? -0.5 : 0.7);
        ctx.beginPath(); ctx.ellipse(0, 0, r.rx * boot, r.rx * r.sq * boot, 0, a0, a0 + 0.55); ctx.stroke();
        ctx.restore();
      });

      // position de chaque nœud sur son orbite
      const byRing = [list.filter((n) => n.ring === 0), list.filter((n) => n.ring === 1)];
      const placed = list.map((n, idx) => {
        const r = rings[n.ring], group = byRing[n.ring];
        const a = (group.indexOf(n) / Math.max(1, group.length)) * TAU + (n.ring ? 0.35 : 0) + t * r.speed;
        const ex = Math.cos(a) * r.rx, ey = Math.sin(a) * r.rx * r.sq;
        const x = cx + (ex * Math.cos(r.phi) - ey * Math.sin(r.phi)) * boot, y = cy + (ex * Math.sin(r.phi) + ey * Math.cos(r.phi)) * boot;
        const pop = reduce ? 1 : Math.max(0, Math.min(1, (t - 0.5 - idx * 0.06) / 0.4));
        return { n, x, y, z: Math.sin(a), a, pop };
      });
      pos.clear(); placed.forEach((p) => pos.set(p.n.id, { x: p.x, y: p.y }));
      const auto = placed.length ? placed[Math.floor(t / 2.8) % placed.length].n.id : "";
      const focus = hover || auto;

      const drawNode = (p: (typeof placed)[number]) => {
        if (p.pop <= 0) return;
        const c = STATE[p.n.state], live = p.n.state === "ok" || p.n.state === "running", f = p.n.id === focus, zf = (p.z + 1) / 2;
        // faisceau noyau → nœud
        const g = ctx.createLinearGradient(cx, cy, p.x, p.y);
        g.addColorStop(0, hex(c, 0)); g.addColorStop(0.35, hex(c, f ? 0.5 : live ? 0.16 : 0.07)); g.addColorStop(1, hex(c, f ? 0.9 : live ? 0.34 : 0.14));
        ctx.strokeStyle = g; ctx.lineWidth = f ? 1.4 : 1; ctx.setLineDash(p.n.state === "idle" ? [3, 6] : []);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.setLineDash([]);
        // paquets de données
        if (live && !reduce) for (let j = 0; j < 2; j++) {
          const q = ((t * 0.42 + p.a * 0.31 + j * 0.5) % 1 + 1) % 1, kk = j ? 1 - q : q;
          ctx.fillStyle = hex(j ? "#ffffff" : c, 0.95 * Math.sin(q * Math.PI));
          ctx.beginPath(); ctx.arc(cx + (p.x - cx) * kk, cy + (p.y - cy) * kk, 1.7, 0, TAU); ctx.fill();
        }
        // losange
        const s = (4.2 + 2.6 * zf) * p.pop * (f ? 1.35 : 1);
        ctx.save(); ctx.translate(p.x, p.y);
        if (p.n.state !== "idle") { ctx.shadowColor = c; ctx.shadowBlur = f ? 18 : 9; }
        const blink = p.n.state === "error" ? (Math.sin(t * 9) > 0 ? 1 : 0.35) : 1;
        ctx.rotate(Math.PI / 4); ctx.fillStyle = "#0b0807"; ctx.strokeStyle = hex(c, blink); ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.rect(-s, -s, s * 2, s * 2); ctx.fill(); ctx.stroke();
        ctx.shadowBlur = 0; ctx.fillStyle = hex(c, blink); ctx.beginPath(); ctx.rect(-s * 0.36, -s * 0.36, s * 0.72, s * 0.72); ctx.fill();
        ctx.restore();
        if (f) { // anneau de visée
          const rr = s * 2.3 + 2 * Math.sin(t * 5);
          ctx.strokeStyle = hex(c, 0.8); ctx.lineWidth = 1;
          for (let q = 0; q < 4; q++) { ctx.beginPath(); ctx.arc(p.x, p.y, rr, q * (TAU / 4) + t + 0.25, q * (TAU / 4) + t + 1.1); ctx.stroke(); }
        }
        // libellé
        if (!small() || f) {
          const right = p.x >= cx, name = p.n.label.length > 20 ? p.n.label.slice(0, 19) + "…" : p.n.label;
          ctx.font = `${f ? 700 : 600} ${f ? 11 : 10}px ${MONO}`; ctx.textAlign = right ? "left" : "right"; ctx.textBaseline = "middle";
          const txt = name.toUpperCase(), tw = ctx.measureText(txt).width;
          let tx = p.x + (right ? 1 : -1) * (s * 1.7 + 6), ty = p.y;
          // pas la place sur le côté : le libellé passe au-dessus du nœud, sans sortir du cadre
          if (right ? tx + tw > w - 14 : tx - tw < 14) { ctx.textAlign = "center"; tx = Math.max(14 + tw / 2, Math.min(w - 14 - tw / 2, p.x)); ty = p.y - s * 1.7 - 9; }
          ctx.lineWidth = 3; ctx.strokeStyle = "rgba(8,6,5,.85)"; ctx.strokeText(txt, tx, ty);
          ctx.fillStyle = f ? "#ffffff" : `rgba(236,228,224,${(0.32 + 0.4 * zf) * p.pop})`; ctx.fillText(txt, tx, ty);
        }
      };
      placed.filter((p) => p.z < 0).forEach(drawNode);

      // la sphère : méridiens, puis particules
      const tilt = 0.34, ct = Math.cos(tilt), st = Math.sin(tilt);
      const project = (x: number, y: number, z: number, extra = 0) => {
        const a = rot + extra, ca = Math.cos(a), sa = Math.sin(a);
        const x1 = x * ca + z * sa, z1 = -x * sa + z * ca;
        const y2 = y * ct - z1 * st, z2 = y * st + z1 * ct, sc = 1 / (1 - z2 * 0.26);
        return [cx + x1 * R * sc, cy + y2 * R * sc, z2] as const;
      };
      ctx.lineWidth = 1;
      for (let c = 0; c < 3; c++) {
        ctx.strokeStyle = hex(brand, 0.2); ctx.beginPath();
        for (let i = 0; i <= 64; i++) {
          const a = (i / 64) * TAU, co = Math.cos(a), si = Math.sin(a);
          const [px, py] = c === 0 ? project(co, 0, si) : c === 1 ? project(co, si, 0) : project(0, co, si);
          if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        }
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "lighter";
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * (0.62 + 0.12 * voice));
      core.addColorStop(0, "rgba(255,255,255,.95)"); core.addColorStop(0.22, hex(hot, 0.85)); core.addColorStop(0.6, hex(brand, 0.42)); core.addColorStop(1, hex(brand, 0));
      ctx.fillStyle = core; ctx.beginPath(); ctx.arc(cx, cy, R * 0.8, 0, TAU); ctx.fill();
      const pulse = 1 + 0.02 * Math.sin(t * 2.2);
      for (const [x, y, z] of PTS) {
        const wave = Math.sin(x * 4 + t * 2.1) * Math.sin(y * 5 - t * 1.7) * Math.sin(z * 3 + t * 1.3);
        const rr = (1 + amp * wave * (1 + 0.8 * voice)) * pulse;
        const [px, py, pz] = project(x * rr, y * rr, z * rr, twist * y * 1.4 * Math.sin(t * 1.6));
        const d = (pz + 1) / 2, sz = 0.7 + 1.7 * d * d;
        ctx.globalAlpha = (0.12 + 0.88 * d * d) * boot;
        ctx.fillStyle = cool > 0.5 ? (d > 0.62 ? "#ffffff" : ice) : d > 0.62 ? hot : brand;
        ctx.fillRect(px - sz / 2, py - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";

      // couronne graduée, arcs d'état, spectre vocal
      ctx.save(); ctx.translate(cx, cy);
      ctx.rotate(-t * 0.1); ctx.strokeStyle = "rgba(255,255,255,.3)"; ctx.lineWidth = 1;
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * TAU, r1 = R * 1.36, r2 = R * (i % 6 ? 1.41 : 1.47);
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); ctx.stroke();
      }
      ctx.rotate(t * 0.1 + t * 0.32); ctx.lineWidth = 2; ctx.strokeStyle = hex(lv.c, 0.9); ctx.shadowColor = lv.c; ctx.shadowBlur = 10;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, 0, R * 1.58, i * (TAU / 3), i * (TAU / 3) + 1.2 * boot); ctx.stroke(); }
      ctx.shadowBlur = 0; ctx.rotate(-t * 0.32 - t * 0.5); ctx.lineWidth = 1; ctx.strokeStyle = hex(brand, 0.7);
      ctx.setLineDash([R * 0.5, R * 0.16, 3, R * 0.16]); ctx.beginPath(); ctx.arc(0, 0, R * 1.22, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      if (spec > 0.02) {
        ctx.rotate(t * 0.5); ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.strokeStyle = cool > 0.5 ? hex(ice, 0.9 * spec) : hex(hot, 0.9 * spec);
        for (let i = 0; i < 72; i++) {
          const a = (i / 72) * TAU - Math.PI / 2, v = Math.abs(Math.sin(i * 0.71 + t * 9.1) * Math.sin(i * 0.23 - t * 5.3));
          const r1 = R * 1.7, r2 = r1 + spec * (3 + R * 0.34 * v * (0.35 + 0.65 * Math.max(0, voice)));
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); ctx.stroke();
        }
      }
      ctx.restore();

      placed.filter((p) => p.z >= 0).forEach(drawNode);

      // lecture du nœud visé, sous la sphère
      if (focus !== shownFocus && focusEl.current) {
        shownFocus = focus;
        const n = list.find((x) => x.id === focus);
        focusEl.current.textContent = n ? `▸ ${n.ring ? "CONNECTEUR" : "AGENT"} · ${n.label.toUpperCase()} — ${n.detail || STATE_LABEL[n.state]}` : "";
        focusEl.current.style.color = n ? STATE[n.state] : "";
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); box.removeEventListener("pointermove", onMove); box.removeEventListener("pointerleave", onLeave); };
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
        {(["ok", "running", "error", "idle"] as const).map((k) => <span key={k}><i style={{ background: STATE[k], boxShadow: k === "idle" ? undefined : `0 0 8px ${STATE[k]}` }} />{STATE_LABEL[k]}</span>)}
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
