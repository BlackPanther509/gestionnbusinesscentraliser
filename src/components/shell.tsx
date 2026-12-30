"use client";
/* eslint-disable @next/next/no-img-element -- photos de profil en data URL, hors next/image */
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { sectionOf, type SectionKey } from "@/lib/permissions";
import { NotificationBell } from "./bell";
import {
  LayoutDashboard, Megaphone, Target, Handshake, Briefcase, Wallet, BookOpen, Settings, Building2, Moon, Sun, LogOut, Search, Plus, Menu, X,
} from "lucide-react";

export type Counts = { followUps: number; rdvTodo: number; requests: number; uncategorized: number; tasks: number; stale: number; toSort: number };
type Tab = { href: string; label: string; count?: keyof Counts };
type Pole = { label: string; icon: typeof LayoutDashboard; tabs: Tab[] };

const POLES: Pole[] = [
  { label: "Aperçu", icon: LayoutDashboard, tabs: [
    { href: "/", label: "Aperçu" }, { href: "/ona", label: "Ona" }, { href: "/perso", label: "Tâches & habitudes", count: "tasks" },
  ]},
  { label: "Marketing", icon: Megaphone, tabs: [
    { href: "/marketing", label: "Réseaux" }, { href: "/marketing/reels", label: "Reels" }, { href: "/marketing/idees", label: "Idées" }, { href: "/marketing/veille", label: "Veille" },
    { href: "/marketing/formulaires", label: "Formulaires" }, { href: "/marketing/liens", label: "Liens" }, { href: "/marketing/sources", label: "Sources" }, { href: "/marketing/ads", label: "Ads" },
  ]},
  { label: "Prospection", icon: Target, tabs: [
    { href: "/prospection", label: "Performance" }, { href: "/prospection/pipeline", label: "Pipeline", count: "followUps" }, { href: "/prospection/inbox", label: "Messagerie", count: "toSort" }, { href: "/prospection/vitesse", label: "Vitesse", count: "stale" },
  ]},
  { label: "Sales", icon: Handshake, tabs: [
    { href: "/sales", label: "Closing" }, { href: "/sales/rdv", label: "Rendez-vous", count: "rdvTodo" }, { href: "/sales/paiements", label: "Paiements" },
    { href: "/sales/commissions", label: "Commissions" }, { href: "/sales/appels", label: "Appels" },
  ]},
  { label: "Delivery", icon: Briefcase, tabs: [{ href: "/delivery", label: "Clients", count: "requests" }] },
  { label: "Finance", icon: Wallet, tabs: [
    { href: "/finance", label: "Rentabilité" }, { href: "/finance/transactions", label: "Transactions", count: "uncategorized" }, { href: "/finance/banque", label: "Banque" },
  ]},
  { label: "Savoir", icon: BookOpen, tabs: [{ href: "/savoir", label: "Base de connaissances" }] },
];
// Espace Agence (METAELITE) : un menu à part, sans rien de l'accompagnement
const POLES_AGENCE: Pole[] = [
  { label: "METAELITE", icon: Building2, tabs: [{ href: "/agence", label: "Aperçu" }] },
];
export type Space = "tenacity" | "agence";
const spaceOf = (path: string): Space => (path === "/agence" || path.startsWith("/agence/") ? "agence" : "tenacity");
const SETTINGS: Pole = { label: "Réglages", icon: Settings, tabs: [{ href: "/reglages", label: "Réglages" }] };
// pages de détail sans onglet propre → onglet parent
const ALIAS: [string, string][] = [["/prospection/leads", "/prospection/pipeline"], ["/assistant", "/ona"], ["/savoir/carte", "/ona"]];

function locate(path: string, all: Pole[]) {
  let p = path;
  for (const [from, to] of ALIAS) if (p.startsWith(from)) p = to;
  let best: { pole: Pole; tab: Tab } | null = null;
  for (const pole of [...all, SETTINGS]) for (const tab of pole.tabs) {
    const hit = tab.href === "/" ? p === "/" : p === tab.href || p.startsWith(tab.href + "/");
    if (hit && (!best || tab.href.length > best.tab.href.length)) best = { pole, tab };
  }
  return best ?? { pole: all[0], tab: all[0].tabs[0] };
}

export function Shell({ company, user, counts, sections, logout, children }: {
  company: string; user: { name: string; role: string; avatarUrl?: string | null }; counts: Counts; sections: SectionKey[]; logout: () => Promise<void>; children: React.ReactNode;
}) {
  const path = usePathname();
  // seules les pages autorisées pour ce membre apparaissent dans le menu
  const ok = (href: string) => { const s = sectionOf(href); return s === null || sections.includes(s); };
  // deux espaces dans le même outil : l'accompagnement (Tenacity) et l'agence (METAELITE)
  const space = spaceOf(path);
  const canSwitch = sections.includes("agence");
  const source = space === "agence" ? POLES_AGENCE : POLES;
  const poles = source.map((p) => ({ ...p, tabs: p.tabs.filter((t) => ok(t.href)) })).filter((p) => p.tabs.length > 0);
  const { pole, tab } = locate(path, source);
  const name = space === "agence" ? "METAELITE" : company;
  const home = space === "agence" ? "/agence" : "/";
  const logo = (size: number, cls: string) => space === "agence"
    ? <span className={`space-mark ${cls}`} style={{ width: size, height: size }} aria-hidden="true">ME</span>
    : <Image src="/logo.png" alt="" width={size} height={size} className={cls} priority={size > 34} />;
  const switcher = canSwitch && (
    <div className="space" role="group" aria-label="Changer d'espace">
      <Link href="/" aria-current={space === "tenacity" ? "true" : undefined}>Tenacity</Link>
      <Link href="/agence" aria-current={space === "agence" ? "true" : undefined}>METAELITE</Link>
    </div>
  );
  // les deux icônes sont rendues, le CSS du template montre la bonne selon html[data-theme]
  const toggleTheme = () => {
    const d = document.documentElement;
    const next = d.dataset.theme === "dark" ? "light" : "dark";
    d.dataset.theme = next;
    try { localStorage.setItem("pilotage:theme", next); } catch {}
  };
  const initials = user.name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  const [menuOpen, setMenuOpen] = useState(false);
  const close = () => setMenuOpen(false);

  return (
    <div className="app" data-space={space}>
      <a className="skip" href="#main">Aller au contenu</a>
      <header className="top">
        <Link className="brand" href={home} aria-label={`${name}, aperçu`}>
          {logo(38, "rounded-xl")}
          <span className="brand__name">{name}</span>
        </Link>
        <nav className="tabs" aria-label={pole.label}>
          <div className="tabs__track">
            {pole.tabs.filter((t) => ok(t.href)).map((t) => (
              <Link key={t.href} className="tab" href={t.href} aria-current={t.href === tab.href ? "page" : undefined}>
                {t.label}{t.count && counts[t.count] > 0 && <span className="tab__count">{counts[t.count]}</span>}
              </Link>
            ))}
          </div>
        </nav>
        <div className="top__tools">
          <button type="button" className="ibtn ibtn--glass nav-toggle" onClick={() => setMenuOpen(true)} aria-label="Ouvrir le menu complet" aria-expanded={menuOpen}>
            <Menu size={18} aria-hidden="true" />
          </button>
          {space === "tenacity" && <form action="/prospection/pipeline" className="search hidden h-11 w-64 xl:inline-flex" role="search">
            <Search size={16} aria-hidden="true" />
            <input name="q" placeholder="Rechercher un lead…" aria-label="Rechercher un lead" />
          </form>}
          <NotificationBell />
          {space === "tenacity" && <Link href="/prospection/pipeline#nouveau" className="btn btn--ink hidden sm:inline-flex"><Plus size={17} aria-hidden="true" /> Nouveau lead</Link>}
          <Link href="/reglages" className="me grid place-items-center" title={`${user.name} · ${user.role} — réglages`} aria-label={`${user.name}, réglages`}>
            {user.avatarUrl ? <img src={user.avatarUrl} alt="" width={40} height={40} /> : <span className="av av--md av--t3">{initials}</span>}
          </Link>
        </div>
      </header>

      {/* Menu complet : toutes les pages avec leur libellé (toujours visible sur grand écran) */}
      {menuOpen && <div className="nav-scrim" onClick={close} aria-hidden="true" />}
      <aside className="nav" data-open={menuOpen} aria-label="Menu principal">
        <div className="nav__head">
          <Link href={home} onClick={close} className="flex min-w-0 items-center gap-2.5">
            {logo(34, "rounded-[10px]")}
            <span className="truncate text-[15px] font-bold">{name}</span>
          </Link>
          <button type="button" className="nav__close" onClick={close} aria-label="Fermer le menu"><X size={18} aria-hidden="true" /></button>
        </div>
        {canSwitch && <div className="nav__space" onClick={close}>{switcher}</div>}
        <div className="nav__scroll">
          {poles.map((p) => (
            <div key={p.label} className="nav__group">
              <div className="nav__label"><p.icon size={14} aria-hidden="true" />{p.label}</div>
              {p.tabs.map((t) => (
                <Link key={t.href} href={t.href} onClick={close} className="nav__link" aria-current={t.href === tab.href ? "page" : undefined}>
                  <span className="truncate">{t.label}</span>
                  {t.count && counts[t.count] > 0 && <span className="nav__count">{counts[t.count]}</span>}
                </Link>
              ))}
            </div>
          ))}
        </div>
        <div className="nav__foot">
          <Link href="/reglages" onClick={close} className="nav__link" aria-current={pole === SETTINGS ? "page" : undefined}><Settings size={16} aria-hidden="true" /> {user.role === "Administrateur" ? "Réglages" : "Mon profil"}</Link>
          <button type="button" className="nav__link dock__theme w-full" onClick={toggleTheme}>
            <Moon size={16} className="ico--moon" aria-hidden="true" /><Sun size={16} className="ico--sun" aria-hidden="true" /> Thème clair / sombre
          </button>
          <form action={logout}><button type="submit" className="nav__link w-full"><LogOut size={16} aria-hidden="true" /> Se déconnecter</button></form>
          <div className="nav__me">{user.avatarUrl ? <img src={user.avatarUrl} alt="" width={28} height={28} className="h-7 w-7 rounded-full object-cover" /> : <span className="av av--sm av--t3">{initials}</span>}<span className="min-w-0"><b className="block truncate text-[13px]">{user.name}</b><small className="block truncate text-[11px] opacity-60">{user.role}</small></span></div>
        </div>
      </aside>

      <nav className="dock" aria-label="Pôles">
        {poles.map((p) => (
          <Link key={p.label} href={p.tabs[0].href} className="dock__btn" aria-label={p.label} aria-current={p.label === pole.label ? "page" : undefined}>
            <p.icon size={18} aria-hidden="true" /><span className="dock__tip">{p.label}</span>
          </Link>
        ))}
        <span className="dock__sep dock__extra" aria-hidden="true" />
        <Link href="/reglages" className="dock__btn dock__extra" aria-label="Réglages" aria-current={pole === SETTINGS ? "page" : undefined}>
          <Settings size={18} aria-hidden="true" /><span className="dock__tip">Réglages</span>
        </Link>
        <button type="button" className="dock__btn dock__theme dock__extra" onClick={toggleTheme} aria-label="Changer de thème (clair / sombre)">
          <Moon size={18} className="ico--moon" aria-hidden="true" /><Sun size={18} className="ico--sun" aria-hidden="true" />
          <span className="dock__tip">Thème clair / sombre</span>
        </button>
        <form action={logout} className="contents">
          <button type="submit" className="dock__btn dock__extra" aria-label="Se déconnecter"><LogOut size={18} aria-hidden="true" /><span className="dock__tip">Se déconnecter</span></button>
        </form>
      </nav>

      <main id="main" className="main">{children}</main>
    </div>
  );
}
