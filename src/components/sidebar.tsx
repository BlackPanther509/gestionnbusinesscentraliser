"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Megaphone, Lightbulb, Radar, FileText, Link2, GitBranch, Target, Columns3, MessagesSquare, Handshake,
  CalendarCheck, CreditCard, Percent, PhoneCall, Briefcase, Wallet, Receipt, Landmark, BookOpen, Network, CheckSquare,
  Bot, Settings, Menu, X, LogOut, ChevronDown,
} from "lucide-react";

export type SidebarCounts = { followUps: number; rdvTodo: number; requests: number; uncategorized: number; tasks: number };
type Item = { href: string; label: string; icon: typeof LayoutDashboard; count?: keyof SidebarCounts; tone?: "amber" };

const NAV: { title: string; items: Item[] }[] = [
  { title: "", items: [
    { href: "/", label: "Aperçu", icon: LayoutDashboard },
    { href: "/assistant", label: "Copilote IA", icon: Bot },
  ]},
  { title: "Marketing", items: [
    { href: "/marketing", label: "Réseaux & contenus", icon: Megaphone },
    { href: "/marketing/idees", label: "Idées & publication", icon: Lightbulb },
    { href: "/marketing/veille", label: "Veille", icon: Radar },
    { href: "/marketing/formulaires", label: "Formulaires", icon: FileText },
    { href: "/marketing/liens", label: "Liens de tracking", icon: Link2 },
    { href: "/marketing/sources", label: "Sources", icon: GitBranch },
  ]},
  { title: "Vendre", items: [
    { href: "/prospection", label: "Prospection", icon: Target },
    { href: "/prospection/pipeline", label: "Pipeline", icon: Columns3, count: "followUps", tone: "amber" },
    { href: "/prospection/inbox", label: "Messagerie", icon: MessagesSquare },
    { href: "/sales", label: "Closing", icon: Handshake },
    { href: "/sales/rdv", label: "Rendez-vous", icon: CalendarCheck, count: "rdvTodo" },
    { href: "/sales/paiements", label: "Paiements", icon: CreditCard },
    { href: "/sales/commissions", label: "Commissions", icon: Percent },
    { href: "/sales/appels", label: "Appels", icon: PhoneCall },
  ]},
  { title: "Livrer", items: [
    { href: "/delivery", label: "Clients", icon: Briefcase, count: "requests", tone: "amber" },
    { href: "/perso", label: "Tâches & habitudes", icon: CheckSquare, count: "tasks" },
  ]},
  { title: "Finance", items: [
    { href: "/finance", label: "Rentabilité", icon: Wallet },
    { href: "/finance/transactions", label: "Transactions", icon: Receipt, count: "uncategorized" },
    { href: "/finance/banque", label: "Banque", icon: Landmark },
  ]},
  { title: "Savoir", items: [
    { href: "/savoir", label: "Base de connaissances", icon: BookOpen },
    { href: "/savoir/carte", label: "Carte du système", icon: Network },
  ]},
];

export function Sidebar({ user, company, logout, counts, goal }: {
  user: { name: string; role: string }; company: string; logout: () => Promise<void>;
  counts: SidebarCounts; goal: { done: number; target: number; daysLeft: number; label: string } | null;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const all = NAV.flatMap((g) => g.items);
  const active = (href: string) => (href === "/" ? path === "/" : path === href || (path.startsWith(href + "/") && !all.some((i) => i.href !== href && i.href.startsWith(href) && path.startsWith(i.href))));
  const initials = user.name.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  const pct = goal && goal.target ? Math.min(100, Math.round((goal.done / goal.target) * 100)) : 0;
  const eur = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0, notation: n >= 100000 ? "compact" : "standard" }).format(n);

  return (
    <>
      <button className="fixed left-3 top-3 z-40 rounded-lg bg-navy p-2 text-white lg:hidden" onClick={() => setOpen(true)} aria-label="Ouvrir le menu"><Menu size={18} /></button>
      {open && <div className="fixed inset-0 z-40 bg-ink/30 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={cn("fixed inset-y-3 left-3 z-50 flex w-60 flex-col rounded-2xl bg-navy text-[#a8adc0] shadow-xl shadow-ink/10 transition-transform lg:translate-x-0", open ? "translate-x-0" : "-translate-x-[110%]")}>
        <div className="flex items-center justify-between px-4 pb-3 pt-4">
          <div className="flex items-center gap-2.5">
            <Image src="/logo.png" alt="" width={34} height={34} className="rounded-lg" priority />
            <div className="leading-tight">
              <div className="text-[15px] font-bold text-white">{company}</div>
              <div className="text-[11px] text-[#7d8299]">Pilotage</div>
            </div>
          </div>
          <button className="rounded-md p-1 hover:bg-white/10 lg:hidden" onClick={() => setOpen(false)} aria-label="Fermer le menu"><X size={16} /></button>
        </div>

        <nav className="flex-1 space-y-3 overflow-y-auto px-3 pb-3">
          {NAV.map((g, gi) => (
            <div key={gi}>
              {g.title && (
                <button onClick={() => setClosed((c) => ({ ...c, [g.title]: !c[g.title] }))} className="flex w-full items-center justify-between px-2 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#6c7189] hover:text-[#a8adc0]">
                  {g.title}<ChevronDown size={12} className={cn("transition", closed[g.title] && "-rotate-90")} />
                </button>
              )}
              {!closed[g.title] && g.items.map((i) => {
                const n = i.count ? counts[i.count] : 0;
                const on = active(i.href);
                return (
                  <Link key={i.href} href={i.href} onClick={() => setOpen(false)} aria-current={on ? "page" : undefined}
                    className={cn("flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[13px] font-medium transition", on ? "bg-white text-ink shadow-sm" : "hover:bg-white/[0.06] hover:text-white")}>
                    <i.icon size={15} className="shrink-0" />
                    <span className="flex-1 truncate">{i.label}</span>
                    {n > 0 && <span className={cn("min-w-5 rounded-full px-1.5 py-px text-center text-[10px] font-bold", i.tone === "amber" ? "bg-amber-400 text-ink" : on ? "bg-zinc-100 text-ink" : "bg-white/10 text-white")}>{n}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
          <Link href="/reglages" onClick={() => setOpen(false)} className={cn("flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[13px] font-medium transition", active("/reglages") ? "bg-white text-ink" : "hover:bg-white/[0.06] hover:text-white")}>
            <Settings size={15} /> Réglages
          </Link>
        </nav>

        {goal && (
          <Link href="/finance" className="mx-3 mb-2 block rounded-xl border border-white/[0.06] bg-white/[0.04] p-3 hover:bg-white/[0.07]">
            <div className="flex items-baseline justify-between text-[11px]"><span>{goal.label}</span><span className="text-sm font-bold text-white">{pct}%</span></div>
            <div className="mt-2 h-1.5 rounded-full bg-white/10"><div className="h-1.5 rounded-full bg-blue" style={{ width: `${pct}%` }} /></div>
            <div className="mt-2 text-[10px] leading-snug text-[#7d8299]">{eur(goal.done)} sur {eur(goal.target)} · {goal.daysLeft} jours restants</div>
          </Link>
        )}

        <div className="mx-3 mb-3 flex items-center gap-2.5 rounded-xl bg-white/[0.04] p-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-bold text-indigo-700">{initials}</div>
          <div className="min-w-0 flex-1 leading-tight"><div className="truncate text-xs font-semibold text-white">{user.name}</div><div className="truncate text-[10px] text-[#7d8299]">{user.role.toLowerCase()}</div></div>
          <form action={logout}><button className="rounded-md p-1.5 hover:bg-white/10" title="Se déconnecter" aria-label="Se déconnecter"><LogOut size={14} /></button></form>
        </div>
      </aside>
    </>
  );
}
