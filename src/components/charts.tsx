"use client";
import { ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend, PieChart, Pie, Cell } from "recharts";

const COLORS = ["#3d7465", "#c8431f", "#d7a91b", "#8e918c", "#6cc59a", "#17191a", "#f2c6b4", "#cfe0d2", "#d9d4ec"];
const TICK = { fontSize: 11, fill: "#8e918c", fontWeight: 500 };
const GRID = "rgba(128,128,128,0.18)";
const TIP = { contentStyle: { background: "var(--float)", border: "1px solid var(--line)", borderRadius: 12, boxShadow: "var(--shadow-pop)", color: "var(--text)", fontSize: 12 }, itemStyle: { color: "var(--text)" }, labelStyle: { color: "var(--muted)" }, cursor: { fill: "rgba(128,128,128,0.08)" } };
const fmt = (v: unknown) => (typeof v === "number" ? new Intl.NumberFormat("fr-FR").format(Math.round(v)) : String(v));

type Row = Record<string, string | number>;

export function LineC({ data, x, series, height = 240 }: { data: Row[]; x: string; series: { key: string; label: string }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ left: -10, right: 8, top: 8 }}>
        <CartesianGrid strokeDasharray="3 4" stroke={GRID} />
        <XAxis dataKey={x} tick={TICK} />
        <YAxis tick={TICK} tickFormatter={fmt} />
        <Tooltip formatter={fmt} {...TIP} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12, color: "var(--muted)" }} iconType="circle" iconSize={8} />}
        {series.map((s, i) => <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={COLORS[i]} strokeWidth={2.5} dot={false} />)}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function BarC({ data, x, series, height = 240, stacked }: { data: Row[]; x: string; series: { key: string; label: string; color?: string }[]; height?: number; stacked?: boolean }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ left: -10, right: 8, top: 8 }}>
        <CartesianGrid strokeDasharray="3 4" stroke={GRID} vertical={false} />
        <XAxis dataKey={x} tick={TICK} />
        <YAxis tick={TICK} tickFormatter={fmt} />
        <Tooltip formatter={fmt} {...TIP} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12, color: "var(--muted)" }} iconType="circle" iconSize={8} />}
        {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color || COLORS[i]} radius={[8, 8, 8, 8]} stackId={stacked ? "a" : undefined} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function PieC({ data, height = 240, colors }: { data: { name: string; value: number }[]; height?: number; colors?: string[] }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="85%" paddingAngle={2}>
          {data.map((_, i) => <Cell key={i} fill={colors?.[i] || COLORS[i % COLORS.length]} />)}
        </Pie>
        <Tooltip formatter={fmt} {...TIP} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

/** Courbe en % (rétention) ou en nombre, pour les petites fiches. */
export function CurveC({ data, x, y, percent, height = 190 }: { data: Row[]; x: string; y: string; percent?: boolean; height?: number }) {
  const show = (v: unknown) => (percent ? `${fmt(v)} %` : fmt(v));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ left: -8, right: 10, top: 8 }}>
        <CartesianGrid strokeDasharray="3 4" stroke={GRID} vertical={false} />
        <XAxis dataKey={x} tick={TICK} minTickGap={36} />
        <YAxis tick={TICK} tickFormatter={show} width={58} domain={[0, "auto"]} />
        <Tooltip formatter={(v) => [show(v), percent ? "Encore là" : "Vues"]} {...TIP} />
        <Line type="monotone" dataKey={y} stroke="var(--brand)" strokeWidth={2.5} dot={data.length < 15 ? { r: 3, fill: "var(--brand)", strokeWidth: 0 } : false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Entonnoir horizontal avec taux de passage étape par étape. */
export function Funnel({ steps }: { steps: { label: string; value: number }[] }) {
  const max = Math.max(1, ...steps.map((s) => s.value));
  return (
    <div className="space-y-2.5">
      {steps.map((s, i) => {
        const prev = i > 0 ? steps[i - 1].value : null;
        const rate = prev ? Math.round((s.value / prev) * 1000) / 10 : null;
        return (
          <div key={s.label}>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-semibold">{s.label}</span>
              <span className="tabular-nums text-zinc-500">{fmt(s.value)}{rate !== null && <span className={rate < 30 ? " text-red-500" : " text-zinc-400"}> · {rate} %</span>}</span>
            </div>
            <span className="meter"><span className="meter__fill meter__fill--pine" style={{ transform: `scaleX(${s.value / max})` }} /></span>
          </div>
        );
      })}
    </div>
  );
}
