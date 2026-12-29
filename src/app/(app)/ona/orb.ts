/**
 * Le moteur visuel d'Ona : un orbe de fils liquides, vivant, qui réagit à ce
 * qu'elle fait (veille, écoute, analyse, réponse). Chaque agent IA et chaque
 * connecteur est un petit orbe relié au grand par une tresse de fils où court
 * la lumière. Dessin sur canvas 2D, sans bibliothèque ; le temps est fourni de
 * l'extérieur (step), ce qui permet de le piloter image par image.
 */
export type OnaNode = { id: string; label: string; state: "ok" | "error" | "idle" | "running"; ring: 0 | 1; detail?: string };
export type OnaMode = "idle" | "listening" | "thinking" | "speaking";

export const ONA_STATE = { ok: "#6ee7b7", error: "#ff5d47", idle: "#7b7f86", running: "#ffd166" } as const;
const TAU = Math.PI * 2;
const SANS = "Urbanist, ui-sans-serif, system-ui, sans-serif";

const rgb = (h: string) => { const n = parseInt(h.replace("#", ""), 16); return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`; };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

type Placed = { n: OnaNode; i: number; x: number; y: number; front: boolean; pop: number; f: boolean; live: boolean; col: string };

export function createOna(cv: HTMLCanvasElement, opt: { main: string; hot: string; reduce?: boolean }) {
  const ctx = cv.getContext("2d")!;
  const MAIN = rgb(opt.main), HOT = rgb(opt.hot), reduce = !!opt.reduce;
  let w = 1, h = 1, dpr = 1, lite = false;
  let T = 0, ph = 0, mode: OnaMode = "idle", nodes: OnaNode[] = [];
  let E = 0.35, spin = 1, cool = 0, talk = 0, think = 0;
  let hover: string | null = null, focus = "";
  let ptx = 0, pty = 0, tx = 0, ty = 0; // pointeur (−1…1) et sa version lissée : l'orbe s'incline vers lui
  const shocks: number[] = [];
  const pos = new Map<string, { x: number; y: number }>();
  // poussière en suspension et étincelles arrachées à la surface
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dust = Array.from({ length: 110 }, () => ({ x: rnd(), y: rnd(), z: 0.2 + rnd() * 0.8, p: rnd() * TAU }));
  type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number };
  const sparks: Spark[] = [];

  const resize = (W: number, H: number, DPR: number) => {
    w = W; h = H; dpr = Math.min(1.5, DPR || 1); lite = W < 560;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  };

  const step = (dt: number) => {
    T += Math.max(0, dt);
    const k = 1 - Math.pow(0.0015, dt);
    E += (({ idle: 0.38, listening: 1, thinking: 0.62, speaking: 1 }[mode]) - E) * k;
    spin += (({ idle: 1, listening: 1.2, thinking: 4.2, speaking: 1.6 }[mode]) - spin) * k;
    cool += ((mode === "listening" ? 1 : 0) - cool) * k;
    talk += ((mode === "speaking" ? 1 : 0) - talk) * k;
    think += ((mode === "thinking" ? 1 : 0) - think) * k;
    ph += spin * dt;
    tx += (ptx - tx) * (1 - Math.pow(0.02, dt)); ty += (pty - ty) * (1 - Math.pow(0.02, dt));
    for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.life += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.985; s.vy = s.vy * 0.985 - 6 * dt; if (s.life > s.max) sparks.splice(i, 1); }
    while (shocks.length && T - shocks[0] > 1.6) shocks.shift();
  };

  const voiceNow = () => mode === "speaking" ? 0.5 + 0.5 * Math.sin(T * 7.3) * Math.sin(T * 2.1) : mode === "listening" ? 0.5 + 0.5 * Math.sin(T * 11) * Math.sin(T * 3.7) : 0;

  const draw = () => {
    const x = ctx, t = ph, voice = voiceNow(), Ev = E * (1 + 0.5 * voice);
    const boot = reduce ? 1 : 1 - Math.pow(1 - Math.min(1, T / 1.8), 3);
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, w, h);
    const cx = w / 2 + tx * 10, cy = h * (lite ? 0.45 : 0.49) + ty * 8;
    const R = Math.min(h * 0.185, w * 0.135) * (0.55 + 0.45 * boot) * (1 + 0.05 * voice);
    x.globalCompositeOperation = "lighter";

    // ── décor : faisceaux, halo, poussière, reflet au sol ──
    x.save(); x.translate(cx, cy); x.rotate(T * 0.03);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU, sp = 0.09 + 0.05 * Math.sin(T * 0.4 + i), L = Math.max(w, h) * 0.75;
      const g = x.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L);
      g.addColorStop(0, `rgba(${MAIN},${0.05 * boot})`); g.addColorStop(0.7, `rgba(${MAIN},${0.012 * boot})`); g.addColorStop(1, `rgba(${MAIN},0)`);
      x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a - sp) * L, Math.sin(a - sp) * L); x.lineTo(Math.cos(a + sp) * L, Math.sin(a + sp) * L); x.closePath(); x.fill();
    }
    x.restore();
    const halo = x.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 3.6);
    halo.addColorStop(0, `rgba(${MAIN},${0.34 + 0.14 * voice})`); halo.addColorStop(0.42, `rgba(${MAIN},.09)`); halo.addColorStop(1, `rgba(${MAIN},0)`);
    x.fillStyle = halo; x.fillRect(0, 0, w, h);
    for (const d of dust) {
      const dx = ((d.x + T * 0.004 * d.z + 1) % 1) * w - tx * 26 * d.z, dy = ((d.y - T * 0.006 * d.z + 1) % 1) * h - ty * 18 * d.z;
      const tw = 0.5 + 0.5 * Math.sin(T * 1.3 + d.p);
      const ds = 1 + 1.6 * d.z; x.fillStyle = `rgba(${HOT},${0.1 + 0.4 * d.z * tw})`; x.fillRect(dx, dy, ds, ds);
    }
    x.save(); x.translate(cx, cy + R * 1.62); x.scale(1, 0.17);
    const fl = x.createRadialGradient(0, 0, 0, 0, 0, R * 2);
    fl.addColorStop(0, `rgba(${HOT},${0.3 + 0.2 * voice})`); fl.addColorStop(0.4, `rgba(${MAIN},.14)`); fl.addColorStop(1, `rgba(${MAIN},0)`);
    x.fillStyle = fl; x.beginPath(); x.arc(0, 0, R * 2, 0, TAU); x.fill(); x.restore();

    // ── les satellites ──
    const byRing = [nodes.filter((n) => n.ring === 0), nodes.filter((n) => n.ring === 1)];
    const rx = [Math.min(R * 2.45, w / 2 - (lite ? 58 : 150)), Math.min(R * 3.75, w / 2 - (lite ? 26 : 96))];
    const ry = [Math.min(R * 1.6, h / 2 - (lite ? 96 : 96)), Math.min(R * 2.12, h / 2 - (lite ? 70 : 62))];
    const auto = nodes.length ? nodes[Math.abs(Math.floor(T / 2.6)) % nodes.length].id : "";
    focus = hover || auto;
    const placed: Placed[] = nodes.map((n, i) => {
      const gr = byRing[n.ring], a = (gr.indexOf(n) / Math.max(1, gr.length)) * TAU + (n.ring ? 0.35 : 0) + T * (n.ring ? -0.035 : 0.05);
      const pop = reduce ? 1 : clamp((T - 0.7 - i * 0.07) / 0.6, 0, 1), e = 1 - Math.pow(1 - pop, 3);
      return {
        n, i, pop: e, f: n.id === focus, live: n.state === "ok" || n.state === "running", col: ONA_STATE[n.state], front: Math.sin(a) >= 0,
        x: cx + Math.cos(a) * rx[n.ring] * (0.4 + 0.6 * e) + Math.cos(T * 0.5 + i) * 4 - tx * 14 * (n.ring ? 1.4 : 1),
        y: cy + Math.sin(a) * ry[n.ring] * (0.4 + 0.6 * e) + Math.sin(T * 0.8 + i * 1.7) * 6 - ty * 10 * (n.ring ? 1.4 : 1),
      };
    });
    pos.clear(); placed.forEach((p) => pos.set(p.n.id, { x: p.x, y: p.y }));

    // tresse : des fils qui se détachent de l'orbe, s'enroulent, se resserrent sur l'agent
    const N = lite ? 4 : 6;
    // zones déjà occupées (les satellites, puis chaque libellé posé) : un libellé ne recouvre rien
    const taken: [number, number, number, number][] = placed.map((p) => [p.x - 13, p.y - 13, p.x + 13, p.y + 13]);
    const tress = (p: Placed) => {
      if (p.pop <= 0) return;
      const c = rgb(p.col), dx = p.x - cx, dy = p.y - cy, len = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx), ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
      x.lineCap = "round";
      for (let j = 0; j < N; j++) {
        const k = N > 1 ? (j - (N - 1) / 2) / ((N - 1) / 2) : 0, sa = ang + k * 0.44;
        const sx = cx + Math.cos(sa) * R * 0.95, sy = cy + Math.sin(sa) * R * 0.95;
        const tw = Math.sin(T * 1.3 + p.i * 1.1 + j * 0.9) * 0.5 + k * 0.9, tw2 = Math.sin(T * 0.9 + p.i * 0.7 + j * 1.7), br = Math.cos(T * 0.8 + p.i);
        const c1x = sx + Math.cos(sa) * len * 0.32 + nx * tw * 26, c1y = sy + Math.sin(sa) * len * 0.32 + ny * tw * 26;
        const c2x = p.x - ux * len * 0.3 - nx * k * 30 * br + nx * tw2 * 14, c2y = p.y - uy * len * 0.3 - ny * k * 30 * br + ny * tw2 * 14;
        const path = () => { x.beginPath(); x.moveTo(sx, sy); x.bezierCurveTo(c1x, c1y, c2x, c2y, p.x, p.y); };
        const g = x.createLinearGradient(sx, sy, p.x, p.y), a = p.pop;
        g.addColorStop(0, `rgba(${HOT},${(p.f ? 0.75 : p.live ? 0.32 : 0.1) * a})`); g.addColorStop(0.6, `rgba(${MAIN},${(p.f ? 0.6 : p.live ? 0.28 : 0.09) * a})`); g.addColorStop(1, `rgba(${c},${(p.f ? 0.95 : p.live ? 0.6 : 0.18) * a})`);
        x.setLineDash([]); x.strokeStyle = g; x.lineWidth = p.f ? 1.35 : 0.85; path(); x.stroke();
        if (p.live && !reduce) { // la lumière court le long du fil, avec une traîne
          const L = len * 1.15, dir = p.n.state === "error" ? -1 : 1, off = -dir * ((t * 0.42 + j * 0.13 + p.i * 0.21) % 1) * L;
          const head = p.n.state === "error" ? rgb(ONA_STATE.error) : "255,255,255";
          for (const [frac, al, lw] of (lite ? [[0.05, 0.85, 1.3]] : [[0.09, 0.22, 1.1], [0.03, 0.95, 1.5]]) as number[][]) {
            x.setLineDash([L * frac, L * (1 - frac)]); x.lineDashOffset = off; x.strokeStyle = `rgba(${head},${al * a})`; x.lineWidth = lw * (p.f ? 1.5 : 1); path(); x.stroke();
          }
        }
      }
      x.setLineDash([]);
    };
    const agent = (p: Placed) => {
      if (p.pop <= 0) return;
      const c = rgb(p.col), s = (lite ? 8.5 : 11) * p.pop * (p.f ? 1.4 : 1), jit = p.n.state === "error" && Math.sin(T * 31 + p.i) > 0.86 ? 2.5 : 0;
      const px = p.x + jit, py = p.y;
      x.globalCompositeOperation = "lighter";
      const gl = x.createRadialGradient(px, py, 0, px, py, s * 3.2);
      gl.addColorStop(0, `rgba(${c},${p.live ? 0.55 : 0.18})`); gl.addColorStop(0.4, `rgba(${c},${p.live ? 0.14 : 0.05})`); gl.addColorStop(1, `rgba(${c},0)`);
      x.fillStyle = gl; x.beginPath(); x.arc(px, py, s * 3.2, 0, TAU); x.fill();
      for (let k = 0; k < 3; k++) { // petit orbe de fils, à l'image du grand
        const a = T * (p.live ? 1.1 : 0.2) * (k % 2 ? -1 : 1) + k * 1.05 + p.i;
        x.strokeStyle = `rgba(${c},${p.live ? 0.92 : 0.45})`; x.lineWidth = 1.1; x.beginPath(); x.ellipse(px, py, s, s * (0.28 + 0.5 * Math.abs(Math.sin(a * 0.7 + k))), a, 0, TAU); x.stroke();
      }
      if (p.n.state === "running") { x.strokeStyle = `rgba(${c},.95)`; x.lineWidth = 2; x.beginPath(); x.arc(px, py, s * 1.5, T * 4, T * 4 + 1.6); x.stroke(); }
      if (p.f) for (let k = 0; k < 2; k++) { const q = ((T * 0.8 + k / 2) % 1 + 1) % 1; x.strokeStyle = `rgba(${c},${0.7 * (1 - q)})`; x.lineWidth = 1.3; x.beginPath(); x.arc(px, py, s * (1.5 + q * 2.2), 0, TAU); x.stroke(); }
      x.fillStyle = "#fff"; x.beginPath(); x.arc(px, py, p.f ? 3.2 : 2.3, 0, TAU); x.fill();
      // libellé
      x.globalCompositeOperation = "source-over";
      if (!lite || p.f) {
        const name = p.n.label.length > 22 ? p.n.label.slice(0, 21) + "…" : p.n.label, fs = p.f ? 13.5 : 12;
        x.font = `${p.f ? 700 : 500} ${fs}px ${SANS}`; x.textBaseline = "middle";
        const tw = x.measureText(name).width;
        let right = px >= cx, lx = px + (right ? 1 : -1) * (s + 10), ly = py;
        if (right ? lx + tw > w - 14 : lx - tw < 14) { right = !right; lx = px + (right ? 1 : -1) * (s + 10); if (right ? lx + tw > w - 14 : lx - tw < 14) { lx = clamp(px - tw / 2, 14, w - 14 - tw); ly = py - s - 14; right = true; } }
        let x0 = right ? lx : lx - tw;
        for (let tries = 0; tries < 3 && taken.some((b) => x0 < b[2] + 6 && x0 + tw > b[0] - 6 && ly - fs / 2 - 4 < b[3] && ly + fs / 2 + 4 > b[1]); tries++) ly += (py >= cy ? 1 : -1) * (fs + 7);
        x0 = clamp(x0, 12, w - 12 - tw); taken.push([x0, ly - fs / 2 - 4, x0 + tw, ly + fs / 2 + 4]);
        if (p.f) { // le satellite visé : une étiquette pleine
          x.fillStyle = "rgba(6,8,10,.82)"; x.strokeStyle = `rgba(${c},.8)`; x.lineWidth = 1;
          x.beginPath(); x.roundRect(x0 - 9, ly - fs * 0.5 - 6, tw + 18, fs + 12, 9); x.fill(); x.stroke();
        } else { x.lineWidth = 3.5; x.strokeStyle = "rgba(6,8,10,.8)"; x.textAlign = "left"; x.strokeText(name, x0, ly); }
        x.textAlign = "left"; x.fillStyle = p.f ? "#ffffff" : `rgba(232,238,242,${0.78 * p.pop})`; x.fillText(name, x0, ly);
      }
      x.globalCompositeOperation = "lighter";
    };

    placed.filter((p) => !p.front).forEach(tress);
    placed.filter((p) => !p.front).forEach(agent);

    // l'orbe masque ce qui passe derrière lui
    x.globalCompositeOperation = "source-over";
    const mask = x.createRadialGradient(cx, cy, R * 0.3, cx, cy, R * 1.08);
    mask.addColorStop(0, "rgba(5,7,9,.92)"); mask.addColorStop(0.8, "rgba(5,7,9,.7)"); mask.addColorStop(1, "rgba(5,7,9,0)");
    x.fillStyle = mask; x.beginPath(); x.arc(cx, cy, R * 1.08, 0, TAU); x.fill();
    x.globalCompositeOperation = "lighter";

    // ── l'orbe de fils liquides ──
    const rot = t * 0.25 + tx * 0.5, tilt = 0.42 + ty * 0.3, ca = Math.cos(rot), sa = Math.sin(rot), ct = Math.cos(tilt), st = Math.sin(tilt);
    const surf = (la: number, lo: number, rad: number, k: number): [number, number, number] => {
      const cl = Math.cos(la), lo2 = lo + think * 0.5 * Math.sin(la * 2 + T * 2);
      const X = cl * Math.cos(lo2), Y = Math.sin(la), Z = cl * Math.sin(lo2);
      const x1 = X * ca + Z * sa, z1 = -X * sa + Z * ca, y2 = Y * ct - z1 * st, z2 = Y * st + z1 * ct;
      const d = 1 + k * (Ev * (0.14 * Math.sin(3 * lo + la * 4 + t * 1.4) * Math.sin(2 * la - t) + 0.065 * Math.sin(7 * lo - t * 2) + 0.04 * Math.sin(5 * la + t * 1.7 + lo))
        + cool * 0.085 * Math.sin(13 * (1 - z2) - T * 9) * Math.exp(-(1 - z2) * 1.3)   // écoute : des rides partent du point qui te fait face
        + talk * 0.075 * voice * Math.sin(la * 7 - T * 8));                              // réponse : des ondes parcourent les fils
      const sc = 1 / (1 - z2 * d * 0.3);
      return [cx + x1 * d * rad * sc, cy + y2 * d * rad * sc, z2];
    };
    const core = x.createRadialGradient(cx, cy, 0, cx, cy, R * 0.8);
    core.addColorStop(0, `rgba(255,255,255,${0.62 + 0.3 * Ev * 0.6})`); core.addColorStop(0.3, `rgba(${HOT},.5)`); core.addColorStop(1, `rgba(${MAIN},0)`);
    x.fillStyle = core; x.beginPath(); x.arc(cx, cy, R * 0.8, 0, TAU); x.fill();
    // trois profondeurs, une passe par profondeur : peu de tracés, donc fluide
    const BK = [{ a: 0.13, lw: 0.6, c: MAIN }, { a: 0.42, lw: 1, c: MAIN }, { a: 0.95, lw: 1.5, c: HOT }];
    const lines = (count: number, segs: number, rad: number, k: number, alpha: number, meridian: boolean) => {
      for (let b = 0; b < 3; b++) {
        x.beginPath();
        for (let L = 0; L < count; L++) {
          let prev: [number, number, number] | null = null;
          for (let i = 0; i <= segs; i++) {
            const u = i / segs;
            const p = meridian ? surf(-Math.PI / 2 + u * Math.PI, (L / count) * TAU, rad, k) : surf(-Math.PI / 2 + ((L + 0.5) / count) * Math.PI, u * TAU, rad, k);
            if (prev) { const z = (p[2] + prev[2]) / 2, bk = z > 0.25 ? 2 : z > -0.35 ? 1 : 0; if (bk === b) { x.moveTo(prev[0], prev[1]); x.lineTo(p[0], p[1]); } }
            prev = p;
          }
        }
        x.strokeStyle = `rgba(${BK[b].c},${BK[b].a * alpha * boot})`; x.lineWidth = BK[b].lw; x.stroke();
      }
    };
    lines(lite ? 8 : 11, lite ? 32 : 44, R * 0.46, 0.6, 0.55, false);                 // un cœur plus petit, à l'intérieur
    lines(lite ? 26 : 40, lite ? 64 : 96, R, 1, 1, false);                            // les fils
    if (think > 0.03) lines(lite ? 10 : 16, lite ? 30 : 44, R, 1, 0.6 * think, true); // en analyse, la trame se referme
    const rim = x.createRadialGradient(cx, cy, R * 0.82, cx, cy, R * 1.2);
    rim.addColorStop(0, `rgba(${MAIN},0)`); rim.addColorStop(0.55, `rgba(${MAIN},${0.22 + 0.12 * voice})`); rim.addColorStop(1, `rgba(${MAIN},0)`);
    x.fillStyle = rim; x.beginPath(); x.arc(cx, cy, R * 1.2, 0, TAU); x.fill();
    const spec = x.createRadialGradient(cx - R * 0.36, cy - R * 0.44, 0, cx - R * 0.36, cy - R * 0.44, R * 0.55);
    spec.addColorStop(0, "rgba(255,255,255,.3)"); spec.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = spec; x.beginPath(); x.arc(cx - R * 0.36, cy - R * 0.44, R * 0.55, 0, TAU); x.fill();

    // étincelles arrachées à la surface, ondes de choc à chaque changement d'état
    if (!reduce) for (let i = 0; i < (lite ? 1 : 2); i++) if (Math.random() < 0.25 + Ev * 0.6 && sparks.length < 160) {
      const a = Math.random() * TAU, v = 18 + Math.random() * 50 * Ev;
      sparks.push({ x: cx + Math.cos(a) * R * 0.98, y: cy + Math.sin(a) * R * 0.98, vx: Math.cos(a) * v - Math.sin(a) * 22, vy: Math.sin(a) * v + Math.cos(a) * 22, life: 0, max: 0.8 + Math.random() * 1.3 });
    }
    for (const s of sparks) { const q = 1 - s.life / s.max; x.fillStyle = `rgba(${HOT},${0.85 * q})`; x.beginPath(); x.arc(s.x, s.y, 0.6 + 1.2 * q, 0, TAU); x.fill(); }
    for (const s0 of shocks) {
      const q = (T - s0) / 1.6, e = 1 - Math.pow(1 - q, 3);
      x.strokeStyle = `rgba(${HOT},${0.7 * (1 - q)})`; x.lineWidth = 2.2 * (1 - q) + 0.4;
      x.beginPath(); x.ellipse(cx, cy, R * (1 + e * 3.2), R * (1 + e * 3.2) * 0.62, 0, 0, TAU); x.stroke();
    }

    placed.filter((p) => p.front).forEach(tress);
    placed.filter((p) => p.front).forEach(agent);
    x.globalCompositeOperation = "source-over";
  };

  return {
    resize, step, draw,
    setMode(m: OnaMode) { if (m !== mode) { mode = m; if (!reduce) shocks.push(T); } },
    setNodes(n: OnaNode[]) { nodes = n; },
    /** Position du pointeur dans le canvas (ou null quand il sort). */
    pointer(px: number | null, py?: number) {
      if (px === null || py === undefined) { hover = null; ptx = 0; pty = 0; return; }
      ptx = clamp((px / w) * 2 - 1, -1, 1); pty = clamp((py / h) * 2 - 1, -1, 1);
      let best: string | null = null, bd = 34 * 34;
      pos.forEach((p, id) => { const d = (p.x - px) ** 2 + (p.y - py) ** 2; if (d < bd) { bd = d; best = id; } });
      hover = best;
    },
    get focus() { return focus; },
  };
}
