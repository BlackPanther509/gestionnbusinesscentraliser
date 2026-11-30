import Link from "next/link";
import { cn } from "@/lib/utils";

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[2rem] font-semibold leading-tight tracking-[-0.025em] text-ink">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Card({ title, action, children, className }: { title?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("card", className)}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-2">
          {title && <h2 className="text-sm font-semibold text-zinc-900">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint, tone, highlight }: { label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: "good" | "bad" | "warn"; highlight?: boolean }) {
  if (highlight) return (
    <div className="rounded-2xl bg-blue p-4 text-white shadow-lg shadow-indigo-600/20">
      <div className="text-xs font-medium text-white/80">{label}</div>
      <div className="mt-1.5 text-[1.6rem] font-bold tabular-nums tracking-tight">{value}</div>
      {hint && <div className="mt-1 text-xs text-white/75">{hint}</div>}
    </div>
  );
  return (
    <div className="card !p-4">
      <div className="text-xs font-medium text-zinc-500">{label}</div>
      <div className={cn("mt-1.5 text-[1.6rem] font-bold tabular-nums tracking-tight text-ink", tone === "good" && "!text-emerald-600", tone === "bad" && "!text-red-600", tone === "warn" && "!text-amber-600")}>{value}</div>
      {hint && <div className="mt-1 text-xs text-zinc-400">{hint}</div>}
    </div>
  );
}

export function Grid({ cols = 4, children }: { cols?: 2 | 3 | 4 | 5 | 6; children: React.ReactNode }) {
  const c = { 2: "grid-cols-1 md:grid-cols-2", 3: "grid-cols-1 md:grid-cols-3", 4: "grid-cols-2 lg:grid-cols-4", 5: "grid-cols-2 md:grid-cols-3 lg:grid-cols-5", 6: "grid-cols-2 md:grid-cols-3 lg:grid-cols-6" }[cols];
  return <div className={cn("grid gap-3 md:gap-4", c)}>{children}</div>;
}

const TONES: Record<string, string> = {
  gray: "bg-zinc-100 text-zinc-700", green: "bg-emerald-50 text-emerald-700", red: "bg-red-50 text-red-700",
  amber: "bg-amber-50 text-amber-700", blue: "bg-blue-50 text-blue-700", indigo: "bg-indigo-50 text-indigo-700", purple: "bg-purple-50 text-purple-700",
};
export function Badge({ children, tone = "gray" }: { children: React.ReactNode; tone?: keyof typeof TONES | string }) {
  return <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap", TONES[tone] || TONES.gray)}>{children}</span>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-dashed border-zinc-200 p-6 text-center text-sm text-zinc-500">{children}</div>;
}

export function Tabs({ items, current }: { items: { href: string; label: string }[]; current: string }) {
  return (
    <div className="mb-5 flex w-fit flex-wrap gap-1 rounded-xl border border-zinc-200 bg-white p-1 text-sm">
      {items.map((i) => (
        <Link key={i.href} href={i.href} className={cn("rounded-md px-3 py-1.5", current === i.href ? "bg-ink font-medium text-white" : "text-zinc-600 hover:text-zinc-900")}>{i.label}</Link>
      ))}
    </div>
  );
}

export function RangePicker({ base, current, extra = "" }: { base: string; current?: string; extra?: string }) {
  const opts = [["7", "7 j"], ["30", "30 j"], ["90", "90 j"], ["365", "12 mois"], ["all", "Tout"]];
  return (
    <div className="flex gap-1 rounded-xl border border-zinc-200 bg-white p-1 text-xs">
      {opts.map(([v, l]) => (
        <Link key={v} href={`${base}?range=${v}${extra}`} className={cn("rounded-md px-2.5 py-1", (current || "30") === v ? "bg-ink font-medium text-white" : "text-zinc-600")}>{l}</Link>
      ))}
    </div>
  );
}

export function Bar({ value, max, tone = "indigo" }: { value: number; max: number; tone?: "indigo" | "green" | "red" | "amber" }) {
  const w = max ? Math.min(100, (value / max) * 100) : 0;
  const c = { indigo: "bg-indigo-500", green: "bg-emerald-500", red: "bg-red-500", amber: "bg-amber-500" }[tone];
  return <div className="h-2 w-full rounded-full bg-zinc-100"><div className={cn("h-2 rounded-full", c)} style={{ width: `${w}%` }} /></div>;
}

export function Health({ score }: { score: number }) {
  const tone = score >= 75 ? "green" : score >= 50 ? "amber" : "red";
  return <Badge tone={tone}>{score >= 75 ? "●" : score >= 50 ? "▲" : "■"} {score}/100</Badge>;
}

export function Notice({ tone = "amber", children }: { tone?: "amber" | "red" | "green" | "blue"; children: React.ReactNode }) {
  const c = { amber: "border-amber-200 bg-amber-50 text-amber-800", red: "border-red-200 bg-red-50 text-red-800", green: "border-emerald-200 bg-emerald-50 text-emerald-800", blue: "border-blue-200 bg-blue-50 text-blue-800" }[tone];
  return <div className={cn("mb-4 rounded-lg border px-4 py-3 text-sm", c)}>{children}</div>;
}

/** Rendu markdown minimal (titres, gras, listes, liens). */
export function Markdown({ text }: { text: string }) {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\*(.+?)\*/g, "<i>$1</i>").replace(/`(.+?)`/g, "<code class='bg-zinc-100 px-1 rounded'>$1</code>").replace(/\[(.+?)\]\((https?:[^)]+)\)/g, "<a class='text-indigo-600 underline' target='_blank' href='$2'>$1</a>");
  const html: string[] = [];
  let inList = false;
  for (const line of text.split("\n")) {
    const l = line.trimEnd();
    const li = l.match(/^\s*[-*•]\s+(.*)/) || l.match(/^\s*\d+\.\s+(.*)/);
    if (li) { if (!inList) { html.push("<ul>"); inList = true; } html.push(`<li>${inline(li[1])}</li>`); continue; }
    if (inList) { html.push("</ul>"); inList = false; }
    const h = l.match(/^(#{1,4})\s+(.*)/);
    if (h) html.push(`<h${Math.min(4, h[1].length + 1)} class="font-semibold mt-3 mb-1">${inline(h[2])}</h${Math.min(4, h[1].length + 1)}>`);
    else if (l.trim()) html.push(`<p>${inline(l)}</p>`);
  }
  if (inList) html.push("</ul>");
  return <div className="prose-sm text-sm leading-relaxed text-zinc-700" dangerouslySetInnerHTML={{ __html: html.join("") }} />;
}

const AVATAR_TONES = ["bg-amber-100 text-amber-800", "bg-indigo-100 text-indigo-700", "bg-rose-100 text-rose-700", "bg-emerald-100 text-emerald-800", "bg-sky-100 text-sky-800", "bg-violet-100 text-violet-700", "bg-orange-100 text-orange-800", "bg-teal-100 text-teal-800"];

/** Avatar à initiales, couleur stable par nom. */
export function Avatar({ name, size = 34 }: { name: string; size?: number }) {
  const initials = name.split(/\s+/).filter(Boolean).map((p) => p[0]).join("").slice(0, 2).toUpperCase() || "?";
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-bold", AVATAR_TONES[h % AVATAR_TONES.length])} style={{ width: size, height: size, fontSize: size * 0.32 }}>{initials}</span>;
}
