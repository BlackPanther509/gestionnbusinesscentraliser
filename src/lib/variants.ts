/** Repère ce qui marche et dit quoi en faire. Chaque vidéo n'est comparée qu'aux autres vidéos du même compte. */
export type Verdict = "gagnante" | "engage" | "normale" | "faible" | null;
export const VERDICT_LABEL: Record<Exclude<Verdict, null>, string> = { gagnante: "À décliner", engage: "Engage fort", normale: "Dans ta moyenne", faible: "Sous ta moyenne" };

export const median = (v: number[]) => {
  if (v.length < 3) return 0; // trop peu de vidéos : la comparaison ne veut rien dire
  const s = [...v].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function verdictOf(vsMedian: number | null, engagement: number, medianEngagement: number): Verdict {
  if (vsMedian === null) return null;
  if (vsMedian >= 3) return "gagnante";
  if (medianEngagement && engagement >= medianEngagement * 1.3 && vsMedian >= 0.5) return "engage";
  return vsMedian < 0.5 ? "faible" : "normale";
}

export const ADVICE: Record<Exclude<Verdict, null>, string> = {
  gagnante: "Ce contenu dépasse 3 fois ta médiane. Garde sa structure et fais plusieurs variantes, en changeant une seule chose à la fois : tu sauras ce qui fait la différence.",
  engage: "Ceux qui le voient réagissent plus que d'habitude, mais peu de gens l'ont vu. Le sujet est bon : refais-le avec une autre première phrase.",
  normale: "Ce contenu est dans ta moyenne. Décline d'abord ceux qui sont marqués « À décliner ».",
  faible: "Ce contenu est sous la moitié de ta médiane. Ne le refais pas tel quel. Après 5 essais faibles sur le même angle, arrête cet angle.",
};

export type Step = { change: string; what: string };
/** Le plan de déclinaison : une variable changée par variante, le reste identique. */
export const PLAN_VARIANTES: Step[] = [
  { change: "Première phrase : erreur fréquente", what: "Ouvre avec l'idée fausse que ton public croit sur ce sujet, puis déroule la même vidéo." },
  { change: "Première phrase : question", what: "Ouvre avec la question exacte qu'on te pose dans les commentaires de cette vidéo, puis réponds." },
  { change: "Format", what: "Même texte, autre image : si c'était face caméra, passe en vlog avec voix off ou en écran commenté." },
  { change: "Profil visé", what: "Même idée, adressée à une seule personne : le salarié, l'entrepreneur ou l'étudiant. Change l'exemple, garde la structure." },
  { change: "Suite", what: "Épisode 2 : réponds au commentaire le plus fréquent et relie le sujet à ton agence d'acquisition en une phrase." },
];

/** Même plan pour un carrousel : une seule chose change à la fois. */
export const PLAN_CARROUSEL: Step[] = [
  { change: "Couverture : erreur fréquente", what: "Remplace le titre de la première slide par l'idée fausse que ton public croit. Le reste ne bouge pas." },
  { change: "Couverture : question", what: "Mets en titre la question exacte qu'on te pose en commentaire, puis garde les mêmes slides." },
  { change: "Format", what: "Transforme-le en Reel : une phrase par slide, lue face caméra." },
  { change: "Profil visé", what: "Même idée, adressée à une seule personne : le salarié, l'entrepreneur ou l'étudiant. Change l'exemple, garde la structure." },
  { change: "Suite", what: "Partie 2 : développe la slide la plus commentée, et finis sur « Écris-moi GO en DM »." },
];

export type Clue = { tone: "bad" | "good" | "info"; title: string; text: string };
type Numbers = { vsMedian: number | null; versus: Record<string, number | null>; skipRate: number | null; avgPct: number | null; duration: number | null; usualDuration: number };
const n1 = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });

/** Ce que les chiffres permettent de dire, sans IA. Ce sont des pistes : aucun seuil extérieur, seulement tes autres vidéos. */
export function cluesOf(r: Numbers): Clue[] {
  const out: Clue[] = [];
  const likes = r.versus.Likes ?? null, comments = r.versus.Commentaires ?? null, shares = r.versus.Partages ?? null;
  if (r.vsMedian === null) out.push({ tone: "info", title: "Pas assez de contenus pour comparer", text: "Il en faut au moins 3 sur ce compte." });
  else if (r.vsMedian < 1) {
    if (likes !== null && likes >= 1) out.push({ tone: "bad", title: "Peu montrée, mais appréciée", text: `Elle fait ×${n1(r.vsMedian)} de tes vues habituelles, et pourtant ceux qui la voient aiment autant ou plus que d'habitude. Le sujet tient : travaille la première phrase et la première image.` });
    else if (likes !== null && likes < 0.8) out.push({ tone: "bad", title: "Peu montrée et peu aimée", text: `Elle fait ×${n1(r.vsMedian)} de tes vues habituelles et ×${n1(likes)} de tes likes habituels pour 1 000 vues. Le sujet ou la façon de le dire accroche moins ton public.` });
    else out.push({ tone: "bad", title: "Moins vue que d'habitude", text: `Elle fait ×${n1(r.vsMedian)} de tes vues habituelles, avec des réactions proches de ta moyenne.` });
  } else out.push({ tone: "good", title: r.vsMedian >= 3 ? "Elle sort du lot" : "Elle tient ta moyenne", text: `Elle fait ×${n1(r.vsMedian)} de tes vues habituelles.` });
  if (r.skipRate !== null) out.push({ tone: "info", title: `${n1(r.skipRate)} % partent avant 3 secondes`, text: "C'est ta première phrase et ta première image qui jouent là." });
  if (r.avgPct !== null) out.push({ tone: "info", title: `Regardée à ${n1(r.avgPct)} % en moyenne`, text: r.avgPct < 50 ? "En moyenne, on part avant la moitié : l'idée principale doit arriver plus tôt." : "Plus de la moitié de la vidéo est regardée en moyenne." });
  if (r.duration && r.usualDuration && r.duration > r.usualDuration * 1.3) out.push({ tone: "info", title: "Plus longue que d'habitude", text: `${Math.round(r.duration)} s, contre ${Math.round(r.usualDuration)} s d'habitude. Teste une version plus courte.` });
  if (shares !== null && shares < 0.6) out.push({ tone: "bad", title: "Peu partagée", text: "Elle parle sans doute de toi plus que d'eux. Ajoute une phrase que quelqu'un a envie d'envoyer à un ami." });
  if (comments !== null && comments < 0.6) out.push({ tone: "bad", title: "Peu commentée", text: "Termine par une seule question, simple et précise." });
  if (comments !== null && comments >= 1.5) out.push({ tone: "good", title: "Elle fait parler", text: "Réponds aux commentaires en vidéo : ce sont tes prochains sujets." });
  return out;
}
