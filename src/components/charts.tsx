"use client";
import { ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend, PieChart, Pie, Cell } from "recharts";

const COLORS = ["#4f46e5", "#10b981", "#f59e0b", "#ef4444", "#06b6d4", "#8b5cf6", "#ec4899", "#84cc16", "#64748b"];
const fmt = (v: unknown) => (typeof v === "number" ? new Intl.NumberFormat("fr-FR").format(Math.round(v)) : String(v));

type Row = Record<string, string | number>;

export function LineC({ data, x, series, height = 240 }: { data: Row[]; x: string; series: { key: string; label: string }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ left: -10, right: 8, top: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f4" />
        <XAxis dataKey={x} tick={{ fontSize: 11, fill: "#71717a" }} />
        <YAxis tick={{ fontSize: 11, fill: "#71717a" }} tickFormatter={fmt} />
        <Tooltip formatter={fmt} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
        {series.map((s, i) => <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={COLORS[i]} strokeWidth={2} dot={false} />)}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function BarC({ data, x, series, height = 240, stacked }: { data: Row[]; x: string; series: { key: string; label: string; color?: string }[]; height?: number; stacked?: boolean }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ left: -10, right: 8, top: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f4" vertical={false} />
        <XAxis dataKey={x} tick={{ fontSize: 11, fill: "#71717a" }} />
        <YAxis tick={{ fontSize: 11, fill: "#71717a" }} tickFormatter={fmt} />
        <Tooltip formatter={fmt} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
        {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color || COLORS[i]} radius={[4, 4, 0, 0]} stackId={stacked ? "a" : undefined} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function PieC({ data, height = 240 }: { data: { name: string; value: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="85%" paddingAngle={2}>
          {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
        </Pie>
        <Tooltip formatter={fmt} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
      </PieChart>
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
              <span className="font-medium text-zinc-700">{s.label}</span>
              <span className="tabular-nums text-zinc-500">{fmt(s.value)}{rate !== null && <span className={rate < 30 ? " text-red-500" : " text-zinc-400"}> · {rate} %</span>}</span>
            </div>
            <div className="h-6 rounded bg-zinc-100"><div className="h-6 rounded bg-gradient-to-r from-indigo-500 to-indigo-400" style={{ width: `${(s.value / max) * 100}%` }} /></div>
          </div>
        );
      })}
    </div>
  );
}
