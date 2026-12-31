import { CYCLE, type CycleItem, type Kind } from "./content-cycle";
import { CYCLE_2 } from "./content-cycle-2";
import { CYCLE_3 } from "./content-cycle-3";

/**
 * Plan de tournage Tenacity Circle (@tedd.tenacity).
 * Une seule source pour : les contenus à tourner (content-cycle.ts) et le cadre que l'IA doit suivre (BRIEF).
 * Les crochets [..] sont des faits que seul Teddy peut donner : ne jamais les remplacer par une invention.
 */

export const BRIEF = `MARQUE : Tenacity Circle, par Teddy (fondateur de Meta Elite, plus de 7 ans de publicité, plus de 200 TPE et PME accompagnées sur 6 ans).
OFFRE : il aide les salariés, les entrepreneurs et les étudiants déterminés à lancer leur agence d'acquisition client, avec la Méthode Ummiz en 5 étapes.
DEUX FAÇONS DE SE FAIRE PAYER : au lead (pack de demandes de devis payé d'avance : 20 € la demande, 4 000 € les 200) ou au forfait mensuel (retainer).
PUBLIC : salariés, entrepreneurs et étudiants francophones qui veulent un business de service sérieux ; offre pensée pour un public musulman (business halal).
HISTOIRE VRAIE DE TEDDY (n'en invente pas d'autre) : foot au meilleur niveau arrêté pour aider sa mère à la naissance de sa petite sœur ; des diplômes, aucun travail ; la Belgique en 2019, vendeur de chaussures chez JD Sports, puis directeur à 23 ans avec 15 personnes ; JD Sports Academy, 6 sélectionnés dans toute l'Europe ; revente de sneakers ; e-commerce au-delà du million de chiffre d'affaires, tout réinvesti en formations, accompagnements, placements et pour sa famille, seul et mal encadré ; Meta Elite ; converti à l'islam, famille chrétienne ; il vit à Jakarta.
ÉLÈVES (seuls faits connus) : Khaled, 5 000 € de chiffre d'affaires en moins de 30 jours ; Ousman, livreur Uber Eats, agence en 59 jours ; Younes, bloqué à 3 000 € par mois, débloqué en 39 jours ; Morgan, jamais lancé une pub, plus de 6 000 € en 7 semaines. Ce sont leurs cas, jamais une promesse.
BUT : développer sa marque personnelle. On doit reconnaître Teddy (sa voix, sa vie, son agence) dans chaque contenu, pas un conseil que n'importe qui pourrait donner.
SUITE : les contenus sont numérotés et sortent dans l'ordre. Un cycle = 21 contenus sur 3 jours : 7 attention, 5 expertise, 3 preuve, 3 connexion, 3 conversion.
TON : tutoiement, présent, phrases courtes, mots simples. Pas de promesse de gain, pas de voiture ni de liasses.

RÈGLE N°1 : un contenu = une idée, un type, une croyance à installer (le mécanisme, Teddy, ou lui-même : « ça marche pour quelqu'un comme moi »), une seule action demandée. Si un autre créateur peut publier le même texte sans rien changer, réécris-le.
OBJECTIONS ET RÉPONSES, pour les contenus de conversion (ne pas changer les réponses) :
- « Je n'ai pas d'argent pour la pub » → le client paie son pack d'avance : tu lances la pub avec son argent.
- « Je ne veux pas démarcher par téléphone » → Teddy n'en fait pas : ses systèmes lui amènent les clients.
- « Pourquoi un artisan paierait 20 € la demande ? » → un seul chantier lui rapporte 5 000 à 60 000 €.
- « C'est une agence marketing de plus » → une agence d'acquisition vend des clients, pas des tâches.
- « Le client ne va pas me payer » → il paie avant que tu commences.
- « Les leads seront mauvais » → chaque demande passe par un formulaire de qualification.
- « Je n'y connais rien en pub » → la méthode part des bases et les agents IA font une grande part du travail.
- « L'IA va tuer ce métier » → l'IA fait le travail ; le client paie toujours pour des chantiers.
- « C'est encore une formation » → Teddy le fait encore tous les jours avec Meta Elite.
- « Ça marche pour toi, pas pour moi » → Khaled et Younes (39 jours) sont partis du même point.
- « Je ne sais pas vendre » → tu suis un script d'appel.
- « Le marché est saturé » → tu prends un métier et une zone.
- « Lequel choisir, au lead ou au forfait ? » → le lead pour entrer, le forfait quand le client est content.
- « Le forfait, c'est l'agence classique » → non : tu restes engagé sur des clients apportés.
- « Est-ce que c'est halal ? » → tu vends un service réel, payé pour un résultat livré.

LES 5 TYPES :
- ATTENTION : part d'un sujet large (argent, travail, liberté, IA, vie à l'étranger, discipline) et rejoint l'agence d'acquisition en une phrase. Fin : « Abonne-toi ».
- EXPERTISE : débloque un frein, une ignorance ou une erreur. Fin : « Enregistre cette vidéo ».
- PREUVE : où il en était, ce qu'il croyait, ce qui bloquait, ce qu'on a changé, où il en est, la leçon. Fin : « Fais le quiz, lien en bio ».
- CONNEXION : un vrai moment, ce qu'il ressent, ce qu'il en tire. Fin : une question ouverte.
- CONVERSION : la phrase du prospect, la réponse, la preuve, l'action. Fin : « Écris-moi GO en message ».
FORMATS À VARIER : face cam, tableau blanc, split screen Miro, vue du dessus, comparatif, écran commenté, réponse à un commentaire, réaction, vlog voix off, texte sur image de vie, carrousel, capture commentée, avant / après, jeu de rôle, vrai ou faux.
FORMATS D'ATTENTION À ALTERNER : réaction à une vidéo (visage et nom cachés), tier list, « ça ou ça », « laisse-moi deviner ».
SUJETS DE MARQUE PERSONNELLE À FAIRE TOURNER : pourquoi il s'est lancé, premier client, échecs, leçon chère, désaccords, mission, qui il aide et qui il refuse, méthodes, convictions, histoires de clients, coulisses, mythes, mode de vie.
PREMIÈRE PHRASE : on comprend le sujet tout de suite, il y a une raison de rester, chaque mot est simple, la phrase est courte et active. Elle utilise la curiosité, une erreur fréquente ou un bénéfice concret (varie les trois), avec une structure de hook déjà éprouvée.
INTERDIT : conseils génériques (motivation, productivité, « 5 astuces »), sujets sans lien avec l'agence d'acquisition, chiffres ou témoignages inventés.`;

export type { Kind } from "./content-cycle";
export const KINDS: Kind[] = ["ATTENTION", "EXPERTISE", "PREUVE", "CONNEXION", "CONVERSION"];
export const END: Record<Kind, string> = { ATTENTION: "Abonne-toi", EXPERTISE: "Enregistre cette vidéo", PREUVE: "Fais le quiz, lien en bio", CONNEXION: "Une question ouverte", CONVERSION: "Écris-moi GO en message" };
/** Une journée de cycle : deux journées de type A/B, puis une avec trois contenus d'attention. */
export const DAY_MIX = [
  ["ATTENTION", "ATTENTION", "EXPERTISE", "EXPERTISE", "PREUVE", "CONNEXION", "CONVERSION"],
  ["ATTENTION", "ATTENTION", "EXPERTISE", "EXPERTISE", "PREUVE", "CONNEXION", "CONVERSION"],
  ["ATTENTION", "ATTENTION", "ATTENTION", "EXPERTISE", "PREUVE", "CONNEXION", "CONVERSION"],
] as Kind[][];

// les anciens étages (TOFU, MOFU, BOFU) restent reconnus : des contenus déjà publiés les portent encore
const PREFIX = /^(#\d+ · )?(TOFU|MOFU|BOFU|ATTENTION|EXPERTISE|PREUVE|CONNEXION|CONVERSION) · /;
/** Numéro d'un contenu (« #012 · … »), ou 0 s'il n'en a pas. */
export const numOf = (title: string) => Number(/^#(\d+)/.exec(title)?.[1] || 0);
/** Première phrase seule, sans numéro ni type : sert à reconnaître un contenu déjà présent. */
export const hookOf = (title: string) => title.replace(PREFIX, "");
export const kindOf = (title: string) => PREFIX.exec(title)?.[2] || "";
export const numbered = (n: number, kind: string, hook: string) => `#${String(n).padStart(3, "0")} · ${kind} · ${hook}`;
export const dayOf = (body: string) => Number(/^Jour (\d+)/.exec(body)?.[1] || 0);

/** Fiche de tournage, au format de la stratégie de contenu. */
export const sheet = (day: number, theme: string, x: CycleItem) =>
  `Jour ${day} : ${theme}${x.i ? `\nSujet : ${x.i}` : ""}
Croyance : ${x.c}
Cible : ${x.p}
Format : ${x.f}
À montrer : ${x.m}
Hook : ${x.h}

SCRIPT
${x.s}

Fin : ${x.end || END[x.k]}

DÉCLINAISONS
${x.d.map((v) => `- ${v}`).join("\n")}`;

/** Le plan dans l'ordre de sortie, numéroté à partir de 1. */
export const ORDERED = [...CYCLE, ...CYCLE_2, ...CYCLE_3].flatMap((d, di) => d.items.map((item) => ({ item, day: di + 1, theme: d.theme }))).map((x, k) => ({
  title: numbered(k + 1, x.item.k, x.item.t), body: sheet(x.day, x.theme, x.item), hook: x.item.t,
}));
