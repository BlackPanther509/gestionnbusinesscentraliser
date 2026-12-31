import type { CycleItem } from "./content-cycle";
/**
 * Jour 13 (contenus 85 à 91) : les vidéos de présentation qui manquaient dans la liste « 13 vidéos qui font signer ».
 * Les autres sujets de cette liste (résultat client, méthode, coulisses, avant / après, objection, offre) existent déjà dans les jours 1 à 12.
 */
const MECA = "Le mécanisme", MOI = "Teddy", LUI = "Lui-même";

export const CYCLE_3: { theme: string; items: CycleItem[] }[] = [
  { theme: "Celles qui font signer", items: [
    { k: "ATTENTION", i: "Ce que tu fais (13 vidéos qui font signer, n° 2)", t: "Mon métier expliqué en 30 secondes. Sans un seul mot compliqué.", h: "Bénéfice concret · modèle « Voilà comment [technique], expliqué en [durée] » · 2,2 M de vues", c: MECA, p: "Salarié", f: "Face cam, chronomètre à l'écran",
      m: "Un chronomètre de 30 secondes qui tourne vraiment.",
      s: `Mon métier expliqué en 30 secondes. Sans un seul mot compliqué.
Un couvreur sait réparer un toit. Mais il ne sait pas où sont les gens qui ont une fuite.
Moi, je les trouve.
Je montre une pub aux habitants de sa ville. Ceux qui ont un projet laissent leur numéro.
Le couvreur les rappelle, il fait son devis, il signe.
Et il me paie pour ça.
C'est tout. Ça s'appelle une agence d'acquisition.
Et j'apprends à des salariés et à des étudiants à lancer la leur.`,
      d: ["La même vidéo avec un paysagiste, puis un cuisiniste", "« Explique ton métier à un enfant de 8 ans »", "À épingler en haut de ton profil"] },
    { k: "ATTENTION", i: "Avec qui tu travailles (n° 3)", t: "Un paysagiste, un serrurier, un nettoyeur de canapés. Ils ont tous le même problème.", h: "Curiosité · modèle « Tous ces [X] ont exactement le même [Y] » · 0,9 M de vues", c: MECA, p: "Entrepreneur", f: "Texte sur images de vie, voix off",
      m: "Trois métiers filmés de près : les mains, les outils, le camion.",
      s: `Un paysagiste, un serrurier, un nettoyeur de canapés. Ils ont tous le même problème.
Ils travaillent bien. Leurs clients sont contents.
Mais quand le chantier finit, ils ne savent pas d'où viendra le suivant.
C'est avec eux que je travaille. Des petites entreprises, en France et outre-mer, qui ont un vrai métier.
Je ne travaille pas avec [le type de client que tu refuses].
Pourquoi eux ? Parce qu'ils décident vite, ils parlent franchement, et un seul bon client change leur mois.
Ce sont eux aussi que mes élèves vont voir en premier.
Tu en connais sûrement un. Il est peut-être dans ta famille.`,
      d: ["Portrait d'un client en 45 secondes [avec son accord]", "« Le client idéal pour débuter »", "Série : un métier, un problème, une solution"] },
    { k: "EXPERTISE", i: "Un tuto (n° 5)", t: "Peu de gens le savent : tu peux voir toutes les pubs de tes concurrents, gratuitement.", h: "Curiosité · modèle « La plupart des gens ne savent pas que tu peux légalement [action] » · 6,8 M de vues", c: MECA, p: "Étudiant", f: "Écran commenté",
      m: "La Bibliothèque publicitaire de Meta, étape par étape. Cache les noms si tu critiques une pub.",
      s: `Peu de gens le savent : tu peux voir toutes les pubs de tes concurrents, gratuitement.
C'est public, et c'est Meta qui le montre.
Un : tape « Bibliothèque publicitaire Meta » dans Google.
Deux : choisis ton pays, puis « toutes les publicités ».
Trois : écris un métier, par exemple « paysagiste ».
Quatre : regarde la date de lancement. Une pub qui tourne depuis des mois, quelqu'un la paie depuis des mois. Il y a sûrement une raison.
Cinq : note trois choses. La première phrase, l'image, et ce qu'on propose.
Fais-le sur dix pubs. Tu vas voir ce qui revient.
Reprends l'idée, jamais le texte ni les images.`,
      d: ["« J'analyse 3 pubs de couvreurs en direct »", "Carrousel : les 5 étapes en captures", "Le même tuto avec le métier demandé en commentaire"] },
    { k: "EXPERTISE", i: "Une démo en direct (n° 8)", t: "Est-ce qu'on peut faire un bon formulaire de devis en cinq minutes ? On essaie.", h: "Curiosité · modèle « Est-ce possible d'avoir un bon [résultat] en [durée] ? » · 2,3 M de vues", c: MECA, p: "Salarié", f: "Écran filmé, chronomètre",
      m: "Ton écran en temps réel. Garde les hésitations, c'est ce qui rend la démo crédible.",
      s: `Est-ce qu'on peut faire un bon formulaire de devis en cinq minutes ? On essaie.
Je lance le chronomètre. Le client : un paysagiste.
Question un : « Quel est ton projet ? » Terrasse, jardin complet, entretien.
Question deux : « Dans quelle ville ? » S'il est hors zone, on ne dérange pas l'artisan.
Question trois : « Tu veux commencer quand ? » Ça sépare les curieux des vrais projets.
Question quatre : « Ton budget ? » Avec des tranches, pour ne pas faire peur.
Et enfin : nom et téléphone.
Stop. [Ton vrai temps au chronomètre.]
Est-il parfait ? Non. On le teste, puis on corrige.
Tu vois, il n'y a rien de magique. Il y a un ordre.`,
      d: ["« Je crée une pub en direct »", "« Mon agent IA contre moi, sur le même formulaire »", "Direct Instagram avec un abonné"] },
    { k: "PREUVE", i: "Tes propres résultats (n° 9)", t: "Regarde ces chiffres. Ce n'est pas un élève, c'est mon agence.", h: "Curiosité · modèle « Regarde [ça]. [Réaction] » · 10,6 M de vues", c: MOI, p: "Entrepreneur", f: "Capture commentée",
      m: "Ton vrai tableau de bord du mois, noms des clients cachés.",
      s: `Regarde ces chiffres. Ce n'est pas un élève, c'est mon agence.
Ce mois-ci, avec Meta Elite : [nombre] demandes livrées, pour [nombre] clients.
Coût moyen d'une demande : [ton vrai coût].
Le client le plus content : [métier], avec [son résultat].
Et celui qui m'a donné du fil à retordre : [métier]. Il s'est passé [le vrai problème]. J'ai corrigé [ce que tu as fait].
Pourquoi je te montre les deux ? Parce qu'un écran où tout est vert, je n'y crois pas.
J'enseigne ce métier. Donc je dois continuer à le faire.
Le mois prochain, je te montre la suite, bonne ou mauvaise.`,
      d: ["Rendez-vous mensuel : « Le mois de mon agence »", "« Ma pire campagne du mois »", "Carrousel : les 4 chiffres que je regarde"] },
    { k: "CONNEXION", i: "Ton histoire (n° 1)", t: "En 2019, je vendais des chaussures. Aujourd'hui, je dirige mon agence depuis Jakarta.", h: "Curiosité · modèle « Il y a [durée] à peine, [X] était [début modeste] » · 2,9 M de vues", c: MOI, p: "Salarié", f: "Face cam et photos d'archives",
      m: "Une photo par étape : JD Sports, l'e-commerce, Jakarta.",
      s: `En 2019, je vendais des chaussures. Aujourd'hui, je dirige mon agence depuis Jakarta.
Entre les deux, rien n'a été droit.
J'avais des diplômes, et pas de travail. Je suis parti en Belgique, vendeur chez JD Sports.
À 23 ans, j'étais directeur, avec 15 personnes.
Ensuite, l'e-commerce. Plus d'un million de chiffre d'affaires. Tout réinvesti, et rien à la fin.
Mais je savais faire de la pub. Alors j'ai créé Meta Elite, et j'ai accompagné plus de 200 entreprises.
Puis Tenacity Circle, pour ceux qui en sont là où j'étais.
Je ne suis pas allé plus vite que les autres. J'ai continué.`, end: "Et toi, tu faisais quoi en 2019 ?",
      d: ["À épingler en haut de ton profil", "La même histoire en 5 stories, à mettre à la une", "Version longue YouTube"] },
    { k: "CONVERSION", i: "Travailler avec toi (n° 12)", t: "Tu te demandes comment ça se passe, si tu travailles avec moi ? Voilà ta première semaine.", h: "Bénéfice concret · modèle « Tu t'es déjà demandé comment c'est, quand… » · 0,4 M de vues", c: LUI, p: "Salarié", f: "Écran filmé et face cam",
      m: "Le Discord, un extrait de coaching (avec accord), puis une correction de pub.",
      s: `Tu te demandes comment ça se passe, si tu travailles avec moi ? Voilà ta première semaine.
[Vérifie chaque étape avec ton vrai déroulé.]
Jour un : on regarde ta situation. Ton temps, ton budget, ton objectif.
Ensuite, tu choisis ton métier et ta zone. Pas dix, un seul.
Puis tu écris ton offre. Tu me l'envoies, et je te la corrige.
À la fin de la semaine, tu parles à un premier artisan.
Tu n'as pas besoin d'être prêt. Tu as besoin d'être présent.
Et quand tu bloques, tu poses ta question, et on te répond.
C'est ce rythme-là que tu veux ? Écris-moi GO en message, et on regarde si c'est le bon moment pour toi.`,
      d: ["Un élève filme sa première semaine [avec son accord]", "« Ce que j'attends de toi »", "Carrousel : semaine 1, 2, 3, 4 [ton vrai programme]"] },
  ] },
];
