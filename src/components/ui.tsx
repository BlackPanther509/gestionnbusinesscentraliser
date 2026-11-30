import Link from "next/link";
import { cn } from "@/lib/utils";

/** En-tête de page : grand titre du template, sous-titre discret, actions à droite. */
export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="head">
      <div className="head__lead">
        <div>
          <h1 className="head__title">{title}</h1>
          {subtitle && <p className="mt-1.5 max-w-2xl text-[13px] text-muted">{subtitle}</p>}
        </div>
      </div>
      {children && <div className="head__actions flex-wrap">{children}</div>}
    </div>
  );
}

export function Card({ title, action, children, className }: { title?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("card", className)}>
      {(title || action) && (
        <div className="card__head">
          {title && <h2 className="card__title">{title}</h2>}
          {action && <div className="card__tools">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

/** Tuile de chiffre. `highlight` = le bloc vert pin du template (un seul par page). */
export function Stat({ label, value, hint, tone, highlight }: { label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: "good" | "bad" | "warn"; highlight?: boolean }) {
  return (
    <div className={cn("card flex flex-col justify-between !p-[18px]", highlight && "!border-transparent")} style={highlight ? { background: "var(--pine)", color: "var(--on-pine)" } : undefined}>
      <div className={cn("text-[12.5px] font-semibold", highlight ? "opacity-80" : "text-muted")}>{label}</div>
      <div className={cn("mt-3 text-[clamp(24px,2.2vw,32px)] font-semibold leading-none tracking-[-0.03em] tabular-nums",
        !highlight && tone === "good" && "text-emerald-600", !highlight && tone === "bad" && "text-red-600", !highlight && tone === "warn" && "text-amber-600")}>{value}</div>
      {hint && <div className={cn("mt-2 text-[12px]", highlight ? "opacity-75" : "text-muted")}>{hint}</div>}
    </div>
  );
}

export function Grid({ cols = 4, children }: { cols?: 2 | 3 | 4 | 5 | 6; children: React.ReactNode }) {
  const c = { 2: "grid-cols-1 md:grid-cols-2", 3: "grid-cols-1 md:grid-cols-3", 4: "grid-cols-2 lg:grid-cols-4", 5: "grid-cols-2 md:grid-cols-3 lg:grid-cols-5", 6: "grid-cols-2 md:grid-cols-3 lg:grid-cols-6" }[cols];
  return <div className={cn("grid gap-4", c)}>{children}</div>;
}

/** Pastille : point de couleur + libellé (le « spill » du template). */
const DOTS: Record<string, string> = {
  gray: "var(--faint)", green: "var(--good)", red: "var(--tomato)", amber: "var(--butter)", blue: "var(--pine)", indigo: "var(--pine)", purple: "var(--ink)",
};
export function Badge({ children, tone = "gray" }: { children: React.ReactNode; tone?: keyof typeof DOTS | string }) {
  return (
    <span className={cn("spill", tone === "red" && "text-red-600")}>
      <i style={{ background: DOTS[tone] || DOTS.gray }} />{children}
    </span>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="empty rounded-[18px] border border-dashed border-zinc-300 !py-7"><p className="empty__text">{children}</p></div>;
}

/** Sélecteur segmenté du template (onglets dans une page). */
export function Tabs({ items, current }: { items: { href: string; label: string }[]; current: string }) {
  return (
    <div className="seg mb-5 flex-wrap">
      {items.map((i) => (
        <Link key={i.href} href={i.href} className={cn("seg__btn", current === i.href && "!text-text")} aria-pressed={current === i.href}
          style={current === i.href ? { background: "var(--glass-3)", boxShadow: "0 2px 8px rgba(0,0,0,.08)" } : undefined}>{i.label}</Link>
      ))}
    </div>
  );
}

export function RangePicker({ base, current, extra = "" }: { base: string; current?: string; extra?: string }) {
  const opts = [["7", "7 j"], ["30", "30 j"], ["90", "90 j"], ["365", "12 mois"], ["all", "Tout"]];
  const cur = current || "30";
  return (
    <div className="seg">
      {opts.map(([v, l]) => (
        <Link key={v} href={`${base}?range=${v}${extra}`} className={cn("seg__btn", cur === v && "!text-text")} aria-pressed={cur === v}
          style={cur === v ? { background: "var(--glass-3)", boxShadow: "0 2px 8px rgba(0,0,0,.08)" } : undefined}>{l}</Link>
      ))}
    </div>
  );
}

/** Jauge du template (meter). */
export function Bar({ value, max, tone = "indigo" }: { value: number; max: number; tone?: "indigo" | "green" | "red" | "amber" }) {
  const w = max ? Math.min(1, value / max) : 0;
  const fill = { indigo: "meter__fill--pine", green: "meter__fill--pine", red: "meter__fill--tomato", amber: "meter__fill--butter" }[tone];
  return <span className="meter"><span className={cn("meter__fill", fill)} style={{ transform: `scaleX(${w})` }} /></span>;
}

export function Health({ score }: { score: number }) {
  const tone = score >= 75 ? "green" : score >= 50 ? "amber" : "red";
  return <Badge tone={tone}>{score}/100</Badge>;
}

export function Notice({ tone = "amber", children }: { tone?: "amber" | "red" | "green" | "blue"; children: React.ReactNode }) {
  const dot = { amber: "var(--butter)", red: "var(--tomato)", green: "var(--good)", blue: "var(--pine)" }[tone];
  return (
    <div className="card mb-4 flex items-start gap-3 !rounded-[18px] !px-4 !py-3 text-[13.5px]">
      <i className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: dot }} aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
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
  return <div className="prose-sm text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: html.join("") }} />;
}

/** Avatar à initiales, teintes pastel du template, couleur stable par nom. */
export function Avatar({ name, size = 34 }: { name: string; size?: number }) {
  const initials = name.split(/\s+/).filter(Boolean).map((p) => p[0]).join("").slice(0, 2).toUpperCase() || "?";
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return <span aria-hidden className={cn("av", `av--t${h % 4}`)} style={{ width: size, height: size, fontSize: size * 0.34 }}>{initials}</span>;
}
