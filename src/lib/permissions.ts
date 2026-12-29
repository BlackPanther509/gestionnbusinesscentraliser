import type { User, Role } from "@prisma/client";

/** Sections de l'app dont le propriétaire peut ouvrir ou fermer l'accès, membre par membre. */
export const SECTIONS = [
  { key: "apercu", label: "Aperçu (chiffres globaux)" },
  { key: "jarvis", label: "Ona (réservé au propriétaire)" },
  { key: "marketing", label: "Marketing & Ads" },
  { key: "prospection", label: "Prospection (pipeline, messagerie)" },
  { key: "sales", label: "Sales (RDV, paiements, commissions, appels)" },
  { key: "delivery", label: "Delivery (clients)" },
  { key: "finance", label: "Banque & finances (réservé au propriétaire)" },
  { key: "savoir", label: "Base de connaissances" },
  { key: "agence", label: "Espace METAELITE (réservé au propriétaire)" },
] as const;
export type SectionKey = (typeof SECTIONS)[number]["key"];

/** Accès par défaut d'un nouveau membre selon son rôle (modifiable ensuite par le propriétaire). */
export const DEFAULT_SECTIONS: Record<Role, SectionKey[]> = {
  ADMIN: SECTIONS.map((s) => s.key),
  SETTER: ["prospection", "savoir"],
  CLOSER: ["prospection", "sales", "savoir"],
  DELIVERY: ["delivery", "savoir"],
};

/** Section à laquelle appartient une URL (null = accessible à tout membre connecté). */
export function sectionOf(path: string): SectionKey | null {
  if (path === "/") return "apercu";
  const map: [string, SectionKey][] = [
    ["/ona", "jarvis"], ["/jarvis", "jarvis"], ["/assistant", "jarvis"], ["/agence", "agence"], ["/marketing", "marketing"], ["/prospection", "prospection"],
    ["/sales", "sales"], ["/delivery", "delivery"], ["/finance", "finance"], ["/savoir", "savoir"],
  ];
  for (const [prefix, key] of map) if (path === prefix || path.startsWith(prefix + "/")) return key;
  return null; // /perso, /reglages (onglet profil) …
}

/** Ona (qui lit toutes les données) et la banque/les finances : jamais partagés, même avec un autre admin. */
export const OWNER_ONLY: SectionKey[] = ["jarvis", "finance", "agence"];

export function allowedSections(u: Pick<User, "role" | "permissions">, owner = false): SectionKey[] {
  const base = u.role === "ADMIN" ? DEFAULT_SECTIONS.ADMIN : ((u.permissions?.length ? u.permissions : DEFAULT_SECTIONS[u.role]) as SectionKey[]);
  return base.filter((k) => SECTIONS.some((s) => s.key === k) && (owner || !OWNER_ONLY.includes(k)));
}

export function canAccess(u: Pick<User, "role" | "permissions">, section: SectionKey | null, owner = false) {
  return section === null || allowedSections(u, owner).includes(section);
}

/** Page d'arrivée d'un membre : la première section à laquelle il a accès. */
const HOME: Record<SectionKey, string> = { apercu: "/", jarvis: "/ona", marketing: "/marketing", prospection: "/prospection/pipeline", sales: "/sales", delivery: "/delivery", finance: "/finance", savoir: "/savoir", agence: "/agence" };
export function homeOf(u: Pick<User, "role" | "permissions">, owner = false) {
  const s = allowedSections(u, owner);
  return s.includes("apercu") ? "/" : s[0] ? HOME[s[0]] : "/reglages";
}
