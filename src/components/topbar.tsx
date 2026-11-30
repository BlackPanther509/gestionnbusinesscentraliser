"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, Bell, Plus, ChevronRight, CalendarDays } from "lucide-react";

const LABELS: Record<string, string> = {
  marketing: "Marketing", idees: "Idées", veille: "Veille", formulaires: "Formulaires", liens: "Liens", sources: "Sources",
  prospection: "Prospection", pipeline: "Pipeline", inbox: "Messagerie", leads: "Lead", sales: "Closing", rdv: "Rendez-vous",
  paiements: "Paiements", commissions: "Commissions", appels: "Appels", delivery: "Clients", finance: "Finance",
  transactions: "Transactions", banque: "Banque", savoir: "Savoir", carte: "Carte", perso: "Tâches", assistant: "Copilote", reglages: "Réglages",
};

export function Topbar({ company, alerts, initials, name, role }: { company: string; alerts: number; initials: string; name: string; role: string }) {
  const path = usePathname();
  const parts = path.split("/").filter(Boolean);
  // Segments sans page propre : on renvoie vers la liste correspondante
  const ALIAS: Record<string, string> = { "/prospection/leads": "/prospection/pipeline" };
  const crumbs = parts.map((p, i) => {
    const href = "/" + parts.slice(0, i + 1).join("/");
    return { href: ALIAS[href] || href, label: LABELS[p] || "Détail" };
  });
  const week = (() => { const d = new Date(); const s = new Date(d.getFullYear(), 0, 1); return Math.ceil(((d.getTime() - s.getTime()) / 864e5 + s.getDay() + 1) / 7); })();
  const q = Math.floor(new Date().getMonth() / 3) + 1;
  return (
    <header className="mb-6 flex flex-wrap items-center gap-3">
      <nav aria-label="Fil d'Ariane" className="flex min-w-0 flex-1 items-center gap-1 text-[13px] text-zinc-500">
        <Link href="/" className="hover:text-ink">{company}</Link>
        {(crumbs.length ? crumbs : [{ href: "/", label: "Aperçu" }]).map((c, i, a) => (
          <span key={c.href} className="flex items-center gap-1">
            <ChevronRight size={13} className="text-zinc-300" />
            {i === a.length - 1 ? <span className="font-medium text-ink">{c.label}</span> : <Link href={c.href} className="hover:text-ink">{c.label}</Link>}
          </span>
        ))}
      </nav>
      <form action="/prospection/pipeline" className="relative hidden md:block">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
        <input name="q" placeholder="Rechercher un lead, un client…" className="h-9 w-72 rounded-lg border border-zinc-200 bg-white pl-9 pr-3 text-[13px] outline-none placeholder:text-zinc-400 focus:border-indigo-400" />
      </form>
      <span className="hidden h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-[13px] font-medium lg:flex"><CalendarDays size={14} className="text-zinc-400" /> T{q} · Semaine {week}</span>
      <Link href="/" aria-label={`${alerts} éléments à traiter`} className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50">
        <Bell size={15} />
        {alerts > 0 && <span className="absolute -right-1.5 -top-1.5 min-w-4 rounded-full bg-red-500 px-1 text-center text-[10px] font-bold text-white">{alerts}</span>}
      </Link>
      <div className="hidden items-center gap-2 pl-1 sm:flex">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-bold text-indigo-700">{initials}</span>
        <div className="leading-tight"><div className="text-[13px] font-semibold">{name}</div><div className="text-[11px] text-zinc-500">{role}</div></div>
      </div>
      <Link href="/prospection/pipeline#nouveau" className="btn h-9"><Plus size={15} /> Nouveau lead</Link>
    </header>
  );
}
