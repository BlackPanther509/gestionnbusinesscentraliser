/**
 * Plan de tournage Tenacity Circle (@tedd.ummiz).
 * Une seule source pour : les contenus à tourner (PLAN) et le cadre que l'IA doit suivre (BRIEF).
 * Les crochets [..] sont des faits que seul Teddy peut donner : ne jamais les remplacer par une invention.
 */

export const BRIEF = `MARQUE : Tenacity Circle, par Teddy (fondateur de Meta Elite, plus de 7 ans de publicité, plus de 200 TPE et PME accompagnées).
OFFRE : il aide ses élèves à lancer leur agence d'acquisition client, avec la Méthode Ummiz en 5 étapes.
DEUX FAÇONS DE SE FAIRE PAYER : au lead (pack de demandes de devis payé d'avance : 20 € la demande, 4 000 € les 200) ou au forfait mensuel (retainer).
PUBLIC : salariés et indépendants francophones qui veulent un business de service sérieux ; offre pensée pour un public musulman (business halal).
TON : tutoiement, présent, phrases courtes, mots simples. Pas de promesse de gain, pas de voiture ni de liasses.

RÈGLE N°1 : chaque contenu répond à UNE objection, avec UNE réponse claire en une phrase.
OBJECTIONS ET RÉPONSES (ne pas en inventer d'autres, ne pas changer les réponses) :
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

7 ANGLES POSSIBLES : écran (preuve montrée), calcul, élève, histoire de Teddy, lifestyle (sa vie à Jakarta prouve la réponse), réponse à un commentaire, erreur fréquente.
3 ÉTAGES : TOFU (casser une idée reçue, appel « Abonne-toi »), MOFU (prouver, appel « Fais le quiz, lien en bio »), BOFU (répondre à la question telle quelle, appel « Envoie-moi PPL en message »).
PREMIÈRE PHRASE : on comprend le sujet tout de suite, il y a une raison de rester, chaque mot est simple, la phrase est courte et active. Elle utilise la curiosité, une erreur fréquente ou un bénéfice concret.
INTERDIT : conseils génériques (motivation, productivité, « 5 astuces »), sujets sans lien avec l'agence d'acquisition, chiffres ou témoignages inventés.`;

type Stage = "TOFU" | "MOFU" | "BOFU";
export type PlanItem = { e: Stage; t: string; o: string; a: string; m: string; r: string };

const CTA: Record<Stage, string> = { TOFU: "Abonne-toi", MOFU: "Fais le quiz, lien en bio", BOFU: "Envoie-moi PPL en message" };

export const PLAN: PlanItem[] = [
  // ───── TOFU : 18
  { e: "TOFU", t: "Tu crois qu'il faut de l'argent pour lancer une agence. C'est faux.", o: "Je n'ai pas d'argent pour la pub", a: "Calcul", m: "Une note à l'écran : 200 demandes × 20 € = 4 000 €, payés d'avance.", r: "Le client paie son pack d'avance : tu lances la pub avec son argent." },
  { e: "TOFU", t: "Arrête d'appeler des artisans à froid.", o: "Je ne veux pas démarcher par téléphone", a: "Erreur fréquente", m: "Ton téléphone posé sur la table, puis une demande qui arrive seule.", r: "Je n'en fais pas : mes systèmes m'amènent les clients." },
  { e: "TOFU", t: "Un paysagiste paie 20 € pour une simple demande de devis. Voilà pourquoi.", o: "Pourquoi un artisan paierait 20 € la demande ?", a: "Calcul", m: "20 € d'un côté, un chantier de 5 000 à 60 000 € de l'autre.", r: "Un seul chantier lui rapporte 5 000 à 60 000 €." },
  { e: "TOFU", t: "Agence marketing ou agence d'acquisition : une seule des deux vend des clients.", o: "C'est une agence marketing de plus", a: "Calcul", m: "Deux colonnes : « des tâches » contre « des clients ».", r: "Une agence d'acquisition vend des clients, pas des tâches." },
  { e: "TOFU", t: "Il y a deux façons de se faire payer avec une agence d'acquisition.", o: "Lequel choisir, au lead ou au forfait ?", a: "Calcul", m: "Deux cartes : « au lead » et « au forfait mensuel ».", r: "Le lead pour entrer, le forfait quand le client est content." },
  { e: "TOFU", t: "L'IA ne tue pas ce métier. Elle fait le travail à ta place.", o: "L'IA va tuer ce métier", a: "Écran", m: "Un de tes agents IA qui écrit une pub en direct.", r: "L'IA fait le travail ; le client paie toujours pour des chantiers." },
  { e: "TOFU", t: "L'erreur qui tue une agence débutante : dépenser en pub avant d'encaisser.", o: "Je n'ai pas d'argent pour la pub", a: "Erreur fréquente", m: "Face caméra, puis l'ordre correct : signer, encaisser, lancer.", r: "Le client paie avant que tu commences." },
  { e: "TOFU", t: "Ma journée à Jakarta avec une agence qui tourne en France.", o: "Je n'ai pas le temps", a: "Lifestyle", m: "Ton réveil, où tu travailles, l'heure où tu fermes l'ordinateur.", r: "[le nombre d'heures que tu travailles vraiment par jour]" },
  { e: "TOFU", t: "Mon bureau ce matin : un ordinateur. C'est tout.", o: "Il faut une équipe et du matériel", a: "Lifestyle", m: "Un plan de ton poste de travail du jour.", r: "Un ordinateur et tes agents IA suffisent pour commencer." },
  { e: "TOFU", t: "Trois choses que je ne fais plus depuis que je vends des demandes de devis.", o: "C'est une agence marketing de plus", a: "Lifestyle", m: "Trois plans courts, un par chose. [tes trois vraies choses]", r: "Tu vends des clients, pas des tâches : le travail change." },
  { e: "TOFU", t: "Pourquoi j'ai appelé ça Tenacity.", o: "Ça marche pour toi, pas pour moi", a: "Ton histoire", m: "Face caméra. [le moment où tu as failli lâcher, et ce qui t'a fait continuer]", r: "Moi aussi j'ai failli lâcher : ce qui compte, c'est de tenir." },
  { e: "TOFU", t: "Ce que j'aurais voulu savoir le premier jour.", o: "Je n'y connais rien en pub", a: "Ton histoire", m: "Face caméra. [la chose que tu ignorais au début]", r: "La méthode part des bases." },
  { e: "TOFU", t: "Le marché n'est pas saturé. Tu regardes juste au mauvais endroit.", o: "Le marché est saturé", a: "Calcul", m: "Une carte : un métier, une zone.", r: "Tu prends un métier et une zone." },
  { e: "TOFU", t: "Tu n'as pas besoin d'être vendeur. Tu as besoin d'un script.", o: "Je ne sais pas vendre", a: "Écran", m: "Les trois premières lignes de ton script d'appel.", r: "Tu suis un script d'appel." },
  { e: "TOFU", t: "Un business halal en ligne, ça existe. Voilà le mien.", o: "Est-ce que c'est halal ?", a: "Ton histoire", m: "Face caméra. [qui l'a validé, et sur quelle base]", r: "Tu vends un service réel, payé pour un résultat livré." },
  { e: "TOFU", t: "7 ans de pub en 30 secondes : ce qui marche pour un artisan.", o: "C'est encore une formation", a: "Écran", m: "Une de tes campagnes Meta Elite en cours.", r: "Je le fais encore tous les jours avec Meta Elite." },
  { e: "TOFU", t: "Les leads ne sont pas « mauvais ». Ils sont mal filtrés.", o: "Les leads seront mauvais", a: "Erreur fréquente", m: "Un formulaire sans questions, puis le tien.", r: "Chaque demande passe par un formulaire de qualification." },
  { e: "TOFU", t: "Une mauvaise journée dans mon agence.", o: "C'est encore une formation", a: "Lifestyle", m: "Une campagne qui ne marche pas, et ce que tu fais dans l'heure.", r: "Je le fais encore tous les jours, les mauvais jours aussi." },
  // ───── MOFU : 10
  { e: "MOFU", t: "Regarde : un pack de 4 000 € encaissé avant la première pub.", o: "Le client ne va pas me payer", a: "Écran", m: "Le paiement reçu (montant visible, nom du client caché).", r: "Il paie avant que tu commences." },
  { e: "MOFU", t: "Je te montre une demande de devis arriver, sans que j'appelle personne.", o: "Je ne veux pas démarcher par téléphone", a: "Écran", m: "La notification, puis la fiche de la demande.", r: "Mes systèmes m'amènent les clients." },
  { e: "MOFU", t: "Même artisan, deux factures : au lead ou au forfait.", o: "Lequel choisir, au lead ou au forfait ?", a: "Calcul", m: "Deux factures côte à côte : 4 000 € les 200 demandes, et [ton tarif mensuel].", r: "Le lead pour entrer, le forfait quand le client est content." },
  { e: "MOFU", t: "Voilà le formulaire qui trie les curieux des vrais clients.", o: "Les leads seront mauvais", a: "Écran", m: "Tes questions de qualification, une par une.", r: "Chaque demande passe par un formulaire de qualification." },
  { e: "MOFU", t: "Je laisse un agent IA écrire ma pub. Regarde le résultat.", o: "Je n'y connais rien en pub", a: "Écran", m: "L'agent au travail, puis la pub finie.", r: "Les agents IA font une grande part du travail." },
  { e: "MOFU", t: "Younes : 39 jours. Voilà ce qu'il a fait, dans l'ordre.", o: "Ça marche pour toi, pas pour moi", a: "Élève", m: "Sa capture ou son message. [son résultat]", r: "Il est parti du même point que toi." },
  { e: "MOFU", t: "Khaled avait la même peur que toi.", o: "Ça marche pour toi, pas pour moi", a: "Élève", m: "Son message. [sa peur du départ et son résultat]", r: "Il est parti du même point que toi." },
  { e: "MOFU", t: "Les 5 étapes pour lancer ton agence d'acquisition.", o: "Je n'y connais rien en pub", a: "Calcul", m: "Carrousel : les bases, niche et offre, machine à leads, vente, développement.", r: "La méthode part des bases, dans l'ordre." },
  { e: "MOFU", t: "Pourquoi je suis passé de l'agence classique à la demande de devis.", o: "C'est une agence marketing de plus", a: "Ton histoire", m: "Face caméra. [ce qui t'a fait changer de modèle]", r: "Je vends des clients, pas des tâches." },
  { e: "MOFU", t: "Comment je choisis une niche : un métier, une zone.", o: "Le marché est saturé", a: "Écran", m: "Ton tableau de choix, avec l'exemple des paysagistes.", r: "Tu prends un métier et une zone." },
  // ───── BOFU : 7
  { e: "BOFU", t: "« J'ai pas le budget pub. » Voilà qui le paie.", o: "Je n'ai pas d'argent pour la pub", a: "Réponse à un commentaire", m: "Le commentaire à l'écran, puis toi face caméra.", r: "Le client paie son pack d'avance." },
  { e: "BOFU", t: "« Encore une formation. » Je te réponds.", o: "C'est encore une formation", a: "Réponse à un commentaire", m: "Le commentaire, puis ton écran Meta Elite du jour.", r: "Je le fais encore tous les jours avec Meta Elite." },
  { e: "BOFU", t: "« Le forfait mensuel, c'est l'agence classique. » Non.", o: "Le forfait, c'est l'agence classique", a: "Réponse à un commentaire", m: "Face caméra, puis ce que contient ton forfait.", r: "Tu restes engagé sur des clients apportés." },
  { e: "BOFU", t: "« Ça marche pour toi, pas pour moi. »", o: "Ça marche pour toi, pas pour moi", a: "Réponse à un commentaire", m: "Les messages de Khaled et de Younes.", r: "Ils sont partis du même point que toi." },
  { e: "BOFU", t: "« Je suis salarié, j'ai pas le temps. »", o: "Je n'ai pas le temps", a: "Réponse à un commentaire", m: "Face caméra. [un élève salarié, si tu en as un]", r: "[le nombre d'heures par semaine qu'il faut vraiment]" },
  { e: "BOFU", t: "« C'est trop cher. » Fais le calcul avec moi.", o: "C'est trop cher", a: "Calcul", m: "[ton prix] face à un seul pack vendu 4 000 €.", r: "Un pack vendu couvre [ton prix]." },
  { e: "BOFU", t: "Ce que tu trouves dans Tenacity Circle, de l'intérieur.", o: "Qu'est-ce que j'ai concrètement ?", a: "Écran", m: "Ton Discord : la méthode, les coachings, les modèles, les retours sur tes pubs.", r: "Tu as la méthode, les coachings et mes retours sur tes pubs." },
];

export const planTitle = (i: PlanItem) => `${i.e} · ${i.t}`;
export const planBody = (i: PlanItem) =>
  `Objection : ${i.o}\nRéponse en une phrase : ${i.r}\nAngle : ${i.a}\nÀ montrer : ${i.m}\nPremière phrase : ${i.t}\nFin : ${CTA[i.e]}`;
