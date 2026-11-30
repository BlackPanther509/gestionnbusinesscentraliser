"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Megaphone, Lightbulb, Radar, FileText, Link2, GitBranch, Target, Columns3, MessagesSquare, Handshake,
  CalendarCheck, CreditCard, Percent, PhoneCall, Briefcase, Wallet, Receipt, Landmark, BookOpen, Network, CheckSquare,
  Bot, Settings, Menu, X, LogOut,
} from "lucide-react";

const NAV = [
  { title: "", items: [{ href: "/", label: "Vue d'ensemble", icon: LayoutDashboard }] },
  { title: "Marketing", items: [
    { href: "/marketing", label: "Réseaux & contenus", icon: Megaphone },
    { href: "/marketing/idees", label: "Idées & publication", icon: Lightbulb },
    { href: "/marketing/veille", label: "Veille concurrents", icon: Radar },
    { href: "/marketing/formulaires", label: "Formulaires / lead magnets", icon: FileText },
    { href: "/marketing/liens", label: "Liens de tracking", icon: Link2 },
    { href: "/marketing/sources", label: "Sources d'acquisition", icon: GitBranch },
  ]},
  { title: "Prospection", items: [
    { href: "/prospection", label: "Performance", icon: Target },
    { href: "/prospection/pipeline", label: "Pipeline", icon: Columns3 },
    { href: "/prospection/inbox", label: "Messagerie unifiée", icon: MessagesSquare },
  ]},
  { title: "Sales", items: [
    { href: "/sales", label: "Closing", icon: Handshake },
    { href: "/sales/rdv", label: "Rendez-vous", icon: CalendarCheck },
    { href: "/sales/paiements", label: "Paiements", icon: CreditCard },
    { href: "/sales/commissions", label: "Commissions", icon: Percent },
    { href: "/sales/appels", label: "Appels & analyses IA", icon: PhoneCall },
  ]},
  { title: "Delivery", items: [{ href: "/delivery", label: "Projets clients", icon: Briefcase }] },
  { title: "Finance", items: [
    { href: "/finance", label: "Rentabilité", icon: Wallet },
    { href: "/finance/transactions", label: "Transactions", icon: Receipt },
    { href: "/finance/banque", label: "Banque", icon: Landmark },
  ]},
  { title: "Savoir", items: [
    { href: "/savoir", label: "Base de connaissances", icon: BookOpen },
    { href: "/savoir/carte", label: "Carte du système", icon: Network },
    { href: "/perso", label: "Tâches & habitudes", icon: CheckSquare },
    { href: "/assistant", label: "Assistant IA", icon: Bot },
  ]},
  { title: "", items: [{ href: "/reglages", label: "Réglages & intégrations", icon: Settings }] },
];

export function Sidebar({ user, company, logout }: { user: { name: string; role: string }; company: string; logout: () => Promise<void> }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/" ? path === "/" : path === href || (path.startsWith(href + "/") && !NAV.flatMap((g) => g.items).some((i) => i.href !== href && i.href.startsWith(href) && path.startsWith(i.href))));
  return (
    <>
      <button className="fixed left-3 top-3 z-40 rounded-lg border border-white/10 bg-brand/80 p-2 text-white backdrop-blur lg:hidden" onClick={() => setOpen(true)} aria-label="Menu"><Menu size={18} /></button>
      {open && <div className="fixed inset-0 z-40 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={cn("fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-white/[0.08] bg-[rgb(14_3_48/0.72)] text-zinc-500 backdrop-blur-2xl transition-transform lg:translate-x-0", open ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex items-center justify-between px-5 py-5">
          <div className="flex items-center gap-3">
            <Image src="/logo.png" alt="" width={36} height={36} className="chamfer-sm" priority />
            <div>
              <div className="font-display text-[13px] font-medium text-white">{company}</div>
              <div className="text-xs text-zinc-400">Pilotage</div>
            </div>
          </div>
          <button className="lg:hidden" onClick={() => setOpen(false)}><X size={18} /></button>
        </div>
        <nav className="flex-1 space-y-4 overflow-y-auto px-3 pb-4">
          {NAV.map((g, gi) => (
            <div key={gi}>
              {g.title && <div className="px-2 pb-1 text-xs font-semibold text-zinc-400">{g.title}</div>}
              {g.items.map((i) => (
                <Link key={i.href} href={i.href} onClick={() => setOpen(false)}
                  aria-current={active(i.href) ? "page" : undefined}
                  className={cn("relative flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] transition", active(i.href) ? "bg-violet/[0.16] text-white before:absolute before:-left-3 before:top-1.5 before:bottom-1.5 before:w-[3px] before:bg-violet" : "hover:bg-white/5 hover:text-white")}>
                  <i.icon size={15} className={cn("shrink-0", active(i.href) && "text-violet")} /> {i.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="flex items-center justify-between border-t border-white/[0.08] px-4 py-3 text-xs">
          <div><div className="font-medium text-white">{user.name}</div><div className="text-zinc-400">{user.role.toLowerCase()}</div></div>
          <form action={logout}><button className="rounded p-1.5 hover:bg-white/10" title="Déconnexion"><LogOut size={15} /></button></form>
        </div>
      </aside>
    </>
  );
}
