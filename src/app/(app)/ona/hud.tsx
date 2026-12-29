"use client";
import { useEffect, useRef, useState } from "react";

type Node = { id: string; label: string; state: "ok" | "error" | "idle" | "running"; ring: 0 | 1; detail?: string };
export type HudMode = "idle" | "listening" | "thinking" | "speaking";

const STATE = { ok: "#6ee7b7", error: "#ff5d47", idle: "#7b7f86", running: "#ffd166" } as const;
const STATE_LABEL = { ok: "actif", running: "en cours", error: "en erreur", idle: "en veille" } as const;
const LEVEL = { green: { c: "#6ee7b7", t: "NOMINAL" }, amber: { c: "#ffd166", t: "VIGILANCE" }, red: { c: "#ff5d47", t: "CRITIQUE" } } as const;
const MODE_TEXT: Record<HudMode, string> = { idle: "EN VEILLE", listening: "J'ÉCOUTE", thinking: "ANALYSE", speaking: "RÉPONSE" };
const SANS = "Urbanist, ui-sans-serif, system-ui, sans-serif";
const TAU = Math.PI * 2;

const hex = (h: string, a: number) => {
  const n = parseInt(h.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
type P = { u: number; v: number; r0: number; sp: number; w: number; px: number; py: number; hue: number };

/**
 * Le noyau d'Ona : un cœur de matière liquide qui se déforme en continu, au
 * centre d'un tourbillon de particules qui laissent des traînées, comme un
 * fluide. Les agents IA et les connecteurs flottent autour, reliés au cœur par
 * des filaments souples parcourus d'impulsions. Tout réagit à ce qu'Ona fait
 * (écoute, analyse, réponse). Dessiné sur un canvas, sans bibliothèque.
 */
export function OnaHud({ nodes, level, alerts, online, mode = "idle" }: { nodes: Node[]; level: "red" | "amber" | "green"; alerts: number; online: string; mode?: HudMode }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const focusEl = useRef<HTMLDivElement>(null);
  const modeRef = useRef(mode);
  const nodesRef = useRef(nodes);
  useEffect(() => { modeRef.current = mode; nodesRef.current = nodes; });

  useEffect(() => {
    const box = wrap.current, cv = canvas.current;
    if (!box || !cv) return;
    const ctx = cv.getContext("2d");
    const trail = document.createElement("canvas"), tx = trail.getContext("2d");
    if (!ctx || !tx) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const css = getComputedStyle(box);
    const brand = css.getPropertyValue("--ona").trim() || "#e8401c";
    const hot = css.getPropertyValue("--ona-hot").trim() || "#ffb39c";
    const ice = "#a8ecff";
    let w = 0, h = 0, dpr = 1, parts: P[] = [];
    const small = () => w < 560;
    const SQ = 0.58; // le tourbillon est vu en biais : un disque écrasé
    const seed = () => {
      const n = small() ? 650 : 1500;
      parts = Array.from({ length: n }, () => {
        const a = Math.random() * TAU, r0 = 1.12 + Math.pow(Math.random(), 1.7) * 2.5;
        return { u: Math.cos(a) * r0, v: Math.sin(a) * r0, r0, sp: 0.5 + Math.random() * 0.9, w: 0.6 + Math.random() * 1.3, px: NaN, py: NaN, hue: Math.random() };
      });
    };
    const resize = () => {
      const r = box.getBoundingClientRect();
      w = r.width; h = r.height; dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = trail.width = Math.round(w * dpr); cv.height = trail.height = Math.round(h * dpr);
      seed();
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(box);

    // survol : le nœud le plus proche du curseur prend le focus
    const pos = new Map<string, { x: number; y: number }>();
    let hover: string | null = null;
    const onMove = (e: PointerEvent) => {
      const r = box.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      let best: string | null = null, bd = 34 * 34;
      pos.forEach((p, id) => { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = id; } });
      hover = best;
    };
    const onLeave = () => { hover = null; };
    box.addEventListener("pointermove", onMove); box.addEventListener("pointerleave", onLeave);
    let visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(box);

    let raf = 0, last = performance.now(), t = 0;
    let flow = 1, pull = 0, cool = 0, wob = 1, talk = 0;
    let shownFocus = "";

    // contour liquide : un cercle déformé par plusieurs ondes lentes
    const blob = (c: CanvasRenderingContext2D, cx: number, cy: number, r: number, ph: number, k: number) => {
      c.beginPath();
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * TAU;
        const d = 1 + k * (0.075 * Math.sin(3 * a + t * 1.15 + ph) + 0.05 * Math.sin(5 * a - t * 1.7 + ph * 2) + 0.06 * Math.sin(2 * a + t * 0.7 - ph) + 0.03 * Math.sin(7 * a + t * 2.3));
        const x = cx + Math.cos(a) * r * d, y = cy + Math.sin(a) * r * d;
        if (i) c.lineTo(x, y); else c.moveTo(x, y);
      }
      c.closePath();
    };

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!visible && !reduce) { raf = requestAnimationFrame(draw); return; }
      t += dt;
      const m = modeRef.current, list = nodesRef.current;
      const k = 1 - Math.pow(0.002, dt);
      flow += (({ idle: 1, listening: 0.7, thinking: 4.2, speaking: 1.6 }[m]) - flow) * k;
      pull += (({ idle: 0, listening: 0.32, thinking: 0.22, speaking: -0.1 }[m]) - pull) * k;
      wob += (({ idle: 1, listening: 2.2, thinking: 1.5, speaking: 1.9 }[m]) - wob) * k;
      cool += ((m === "listening" ? 1 : 0) - cool) * k;
      talk += ((m === "speaking" ? 1 : 0) - talk) * k;
      const boot = reduce ? 1 : 1 - Math.pow(1 - Math.min(1, t / 1.6), 3);
      const voice = m === "speaking" ? 0.5 + 0.5 * Math.sin(t * 7.3) * Math.sin(t * 2.1) : m === "listening" ? 0.5 + 0.5 * Math.sin(t * 11) * Math.sin(t * 3.7) : 0;
      const cx = w / 2, cy = h * (small() ? 0.44 : 0.5);
      const R = Math.min(h * 0.17, w * 0.15) * (0.55 + 0.45 * boot) * (1 + 0.05 * voice);
      const main = cool > 0.5 ? ice : brand, light = cool > 0.5 ? "#ffffff" : hot;

      // ── 1. le fluide : les particules laissent une traînée qui s'estompe ──
      tx.setTransform(dpr, 0, 0, dpr, 0, 0);
      tx.globalCompositeOperation = "destination-out"; tx.fillStyle = `rgba(0,0,0,${reduce ? 1 : 0.075})`; tx.fillRect(0, 0, w, h);
      tx.globalCompositeOperation = "lighter"; tx.lineCap = "round";
      const reach = Math.min(w / 2 / (R * 3.75), 1.25);
      const steps = reduce ? 60 : 1;
      for (const p of parts) {
        for (let s = 0; s < steps; s++) {
          const r = Math.hypot(p.u, p.v) || 0.001, ux = p.u / r, uy = p.v / r;
          // rotation (plus vite près du cœur), turbulence, rappel vers sa bande, ondes quand elle parle
          const sw = (0.42 * p.sp * flow) / Math.pow(r, 0.9);
          const nz = Math.sin(p.u * 1.7 + t * 0.6 + p.hue * 6) * Math.cos(p.v * 1.9 - t * 0.5);
          const target = p.r0 * (1 - pull) + talk * 0.16 * Math.sin(t * 7 - r * 3.2) + 0.1 * Math.sin(t * 0.9 + p.hue * 9);
          const rad = (target - r) * 1.5 + nz * 0.34;
          const step = reduce ? 0.03 : dt;
          p.u += (-uy * sw * r + ux * rad) * step; p.v += (ux * sw * r + uy * rad) * step;
        }
        const x = cx + p.u * R * reach * boot, y = cy + p.v * R * reach * SQ * boot;
        if (!Number.isNaN(p.px) && Math.abs(x - p.px) < 60) {
          const depth = 0.55 + 0.45 * (p.v / 3.6 + 0.5);
          tx.strokeStyle = hex(p.hue > 0.82 ? "#ffffff" : p.hue > 0.5 ? light : main, (0.2 + 0.5 * depth) * boot);
          tx.lineWidth = p.w * (0.7 + 0.6 * depth);
          tx.beginPath(); tx.moveTo(p.px, p.py); tx.lineTo(x, y); tx.stroke();
        }
        p.px = x; p.py = y;
      }

      // ── 2. la scène ──
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      const halo = ctx.createRadialGradient(cx, cy, R * 0.3, cx, cy, R * 3.6);
      halo.addColorStop(0, hex(main, 0.36 + 0.14 * voice)); halo.addColorStop(0.4, hex(main, 0.1)); halo.addColorStop(1, hex(main, 0));
      ctx.fillStyle = halo; ctx.fillRect(0, 0, w, h);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(trail, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // les satellites flottent sur deux courbes lentes autour du cœur
      const byRing = [list.filter((n) => n.ring === 0), list.filter((n) => n.ring === 1)];
      const radii = [Math.min(R * 2.5, w / 2 - (small() ? 54 : 120)), Math.min(R * 3.9, w / 2 - (small() ? 26 : 60))];
      const placed = list.map((n, idx) => {
        const group = byRing[n.ring], rx = radii[n.ring];
        const a = (group.indexOf(n) / Math.max(1, group.length)) * TAU + (n.ring ? 0.35 : 0) + t * (n.ring ? -0.04 : 0.06);
        const bob = Math.sin(t * 0.8 + idx * 1.7) * 7;
        const x = cx + Math.cos(a) * rx * boot + Math.cos(t * 0.5 + idx) * 4, y = cy + Math.sin(a) * rx * SQ * 1.02 * boot + bob;
        const pop = reduce ? 1 : Math.max(0, Math.min(1, (t - 0.6 - idx * 0.07) / 0.5));
        return { n, x, y, z: Math.sin(a), idx, pop };
      });
      pos.clear(); placed.forEach((p) => pos.set(p.n.id, { x: p.x, y: p.y }));
      const auto = placed.length ? placed[Math.floor(t / 2.8) % placed.length].n.id : "";
      const focus = hover || auto;

      // filaments : des courbes souples entre le cœur et chaque satellite
      for (const p of placed) {
        if (p.pop <= 0) continue;
        const c = STATE[p.n.state], live = p.n.state === "ok" || p.n.state === "running", f = p.n.id === focus;
        const dx = p.x - cx, dy = p.y - cy, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
        const sway = Math.sin(t * 1.1 + p.idx * 1.3) * len * 0.2 * (f ? 1.15 : 1);
        const sx = cx + (dx / len) * R * 0.86, sy = cy + (dy / len) * R * 0.86;
        const qx = (sx + p.x) / 2 + nx * sway, qy = (sy + p.y) / 2 + ny * sway;
        const g = ctx.createLinearGradient(sx, sy, p.x, p.y);
        g.addColorStop(0, hex(light, (f ? 0.95 : live ? 0.55 : 0.2) * p.pop)); g.addColorStop(1, hex(c, (f ? 0.95 : live ? 0.5 : 0.18) * p.pop));
        ctx.strokeStyle = g; ctx.lineCap = "round";
        ctx.globalAlpha = 0.22; ctx.lineWidth = f ? 9 : 5; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(qx, qy, p.x, p.y); ctx.stroke();
        ctx.globalAlpha = 1; ctx.lineWidth = f ? 1.8 : 1.1; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(qx, qy, p.x, p.y); ctx.stroke();
        if (live && !reduce) for (let j = 0; j < 3; j++) { // impulsions qui remontent le filament
          const q = ((t * 0.36 + p.idx * 0.23 + j / 3) % 1 + 1) % 1, i = 1 - q;
          const bx = i * i * sx + 2 * i * q * qx + q * q * p.x, by = i * i * sy + 2 * i * q * qy + q * q * p.y;
          const gl = ctx.createRadialGradient(bx, by, 0, bx, by, 7);
          gl.addColorStop(0, hex("#ffffff", 0.95 * Math.sin(q * Math.PI))); gl.addColorStop(0.4, hex(c, 0.5 * Math.sin(q * Math.PI))); gl.addColorStop(1, hex(c, 0));
          ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(bx, by, 7, 0, TAU); ctx.fill();
        }
      }

      // le cœur liquide : trois nappes qui glissent l'une sur l'autre
      for (let i = 0; i < 3; i++) {
        const rr = R * (1.16 - i * 0.14);
        const g = ctx.createRadialGradient(cx - R * 0.18, cy - R * 0.22, 0, cx, cy, rr * 1.1);
        g.addColorStop(0, hex("#ffffff", i === 2 ? 0.9 : 0.1)); g.addColorStop(0.28, hex(light, i === 2 ? 0.6 : 0.3)); g.addColorStop(0.68, hex(main, 0.42)); g.addColorStop(1, hex(main, 0.03));
        ctx.fillStyle = g; blob(ctx, cx, cy, rr, i * 2.1, wob * (1 + 0.6 * voice)); ctx.fill();
      }
      ctx.lineWidth = 1.4; ctx.strokeStyle = hex(light, 0.75); blob(ctx, cx, cy, R * 1.17, 0, wob * (1 + 0.6 * voice)); ctx.stroke();
      // ondes qui s'échappent quand elle écoute ou répond
      if (voice > 0 || talk > 0.05 || cool > 0.05) for (let i = 0; i < 3; i++) {
        const q = ((t * 0.55 + i / 3) % 1 + 1) % 1;
        ctx.lineWidth = 1.5; ctx.strokeStyle = hex(light, 0.5 * (1 - q) * Math.max(talk, cool));
        blob(ctx, cx, cy, R * (1.25 + q * 1.5), i * 1.3, wob * 0.8); ctx.stroke();
      }
      // reflet, comme sur une goutte
      const sp = ctx.createRadialGradient(cx - R * 0.34, cy - R * 0.42, 0, cx - R * 0.34, cy - R * 0.42, R * 0.5);
      sp.addColorStop(0, "rgba(255,255,255,.55)"); sp.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = sp; ctx.beginPath(); ctx.arc(cx - R * 0.34, cy - R * 0.42, R * 0.5, 0, TAU); ctx.fill();

      // les satellites : des gouttes de lumière
      for (const p of placed) {
        if (p.pop <= 0) continue;
        const c = STATE[p.n.state], f = p.n.id === focus, zf = (p.z + 1) / 2;
        const breathe = p.n.state === "error" ? 0.6 + 0.4 * Math.abs(Math.sin(t * 5)) : 0.85 + 0.15 * Math.sin(t * 2 + p.idx);
        const s = (5 + 3 * zf) * p.pop * (f ? 1.5 : 1);
        ctx.globalCompositeOperation = "lighter";
        const gl = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, s * 4.2);
        gl.addColorStop(0, hex(c, (p.n.state === "idle" ? 0.22 : 0.6) * breathe)); gl.addColorStop(0.35, hex(c, 0.16 * breathe)); gl.addColorStop(1, hex(c, 0));
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(p.x, p.y, s * 4.2, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = "source-over";
        const orb = ctx.createRadialGradient(p.x - s * 0.3, p.y - s * 0.35, 0, p.x, p.y, s);
        orb.addColorStop(0, "#ffffff"); orb.addColorStop(0.45, hex(c, p.n.state === "idle" ? 0.7 : 1)); orb.addColorStop(1, hex(c, 0.25));
        ctx.fillStyle = orb; ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, TAU); ctx.fill();
        if (f) for (let i = 0; i < 2; i++) { // onde douce autour du satellite visé
          const q = ((t * 0.9 + i / 2) % 1 + 1) % 1;
          ctx.strokeStyle = hex(c, 0.8 * (1 - q)); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(p.x, p.y, s * (1.6 + q * 2.6), 0, TAU); ctx.stroke();
        }
        if (!small() || f) {
          const right = p.x >= cx, name = p.n.label.length > 20 ? p.n.label.slice(0, 19) + "…" : p.n.label;
          ctx.font = `${f ? 700 : 500} ${f ? 12.5 : 11.5}px ${SANS}`; ctx.textAlign = right ? "left" : "right"; ctx.textBaseline = "middle";
          const tw = ctx.measureText(name).width;
          let lx = p.x + (right ? 1 : -1) * (s + 9), ly = p.y;
          // pas la place sur le côté : le libellé passe au-dessus, sans sortir du cadre
          if (right ? lx + tw > w - 14 : lx - tw < 14) { ctx.textAlign = "center"; lx = Math.max(14 + tw / 2, Math.min(w - 14 - tw / 2, p.x)); ly = p.y - s - 12; }
          ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(8,6,5,.8)"; ctx.strokeText(name, lx, ly);
          ctx.fillStyle = f ? "#ffffff" : `rgba(240,232,228,${(0.45 + 0.4 * zf) * p.pop})`; ctx.fillText(name, lx, ly);
        }
      }

      if (focus !== shownFocus && focusEl.current) {
        shownFocus = focus;
        const n = list.find((x) => x.id === focus);
        focusEl.current.textContent = n ? `${n.ring ? "Connecteur" : "Agent"} · ${n.label} — ${n.detail || STATE_LABEL[n.state]}` : "";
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
