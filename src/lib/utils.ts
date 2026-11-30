import clsx, { type ClassValue } from "clsx";
export const cn = (...c: ClassValue[]) => clsx(c);

export const eur = (n: number | null | undefined, digits = 0) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: digits }).format(n ?? 0);
export const num = (n: number | null | undefined) => new Intl.NumberFormat("fr-FR").format(Math.round(n ?? 0));
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);
export const fmtPct = (a: number, b: number) => `${pct(a, b)} %`;
export const dateFr = (d: Date | string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" }) : "—";
export const dateTimeFr = (d: Date | string | null | undefined) =>
  d ? new Date(d).toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";
export const hoursBetween = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 36e5;

export function slugify(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 50);
}

export function startOfDay(d = new Date()) {
  const x = new Date(d); x.setHours(0, 0, 0, 0); return x;
}
export function daysAgo(n: number) {
  const x = startOfDay(); x.setDate(x.getDate() - n); return x;
}

/** Période depuis ?range=7|30|90|365|all */
export function rangeFrom(range?: string): { from: Date; label: string; days: number } {
  const days = range === "all" ? 3650 : Number(range) || 30;
  return { from: daysAgo(days), days, label: range === "all" ? "Depuis le début" : `${days} derniers jours` };
}

export const PLATFORM_LABEL: Record<string, string> = {
  INSTAGRAM: "Instagram", LINKEDIN: "LinkedIn", YOUTUBE: "YouTube", TIKTOK: "TikTok", FACEBOOK: "Facebook",
  EMAIL: "Email", WEBSITE: "Site web", OTHER: "Autre",
};
export const LEAD_STATUS_LABEL: Record<string, string> = {
  NEW: "À contacter", CONTACTED: "Contacté", REPLIED: "A répondu", CONVERSATION: "En conversation",
  FOLLOW_UP: "À relancer", BOOKED: "RDV pris", WON: "Signé", LOST: "Perdu", NO_FIT: "Pas qualifié",
};
export const EXPENSE_CATEGORIES = [
  "Revenus clients", "Publicité", "Logiciels & abonnements", "Prestataires & freelances", "Salaires & commissions",
  "Impôts & charges sociales", "Frais bancaires", "Formation", "Déplacements & repas", "Matériel", "Transfert interne", "Autre",
];

export function groupCount<T>(arr: T[], key: (t: T) => string | null | undefined) {
  const m = new Map<string, number>();
  for (const a of arr) { const k = key(a) || "—"; m.set(k, (m.get(k) || 0) + 1); }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}
export const STAGES = ["Onboarding", "Audit", "Mise en place", "Optimisation", "Renouvellement", "Terminé"];

/** Canaux proposés dans les formulaires (LinkedIn n'est pas utilisé). */
export const CHANNEL_OPTIONS = Object.keys(PLATFORM_LABEL).filter((k) => k !== "LINKEDIN");
