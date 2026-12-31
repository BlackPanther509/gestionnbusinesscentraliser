/**
 * Deux cycles de 21 contenus (7 attention, 5 expertise, 3 preuve, 3 connexion, 3 conversion), dans l'ordre de sortie.
 * Les crochets [..] sont des faits que seul Teddy peut donner : ne jamais les remplacer par une invention.
 * h : la mécanique du hook, puis le modèle éprouvé dont il reprend la structure (banque de 404 hooks) ou la vidéo de Teddy qui a déjà marché.
 */
export type Kind = "ATTENTION" | "EXPERTISE" | "PREUVE" | "CONNEXION" | "CONVERSION";
/** i : le sujet de départ, quand le contenu vient d'une liste d'idées. */
export type CycleItem = { k: Kind; i?: string; t: string; h: string; c: string; p: string; f: string; m: string; s: string; end?: string; d: [string, string, string] };

const MECA = "Le mécanisme", MOI = "Teddy", LUI = "Lui-même";

export const CYCLE: { theme: string; items: CycleItem[] }[] = [
  { theme: "L'argent est là où personne ne regarde", items: [
    { k: "ATTENTION", t: "Ce paysagiste signe des chantiers à 60 000 €. Et il cherche encore des clients.", h: "Curiosité · modèle « Ce [métier] gagne [montant]… » · 6,2 M de vues", c: MECA, p: "Salarié", f: "Texte sur images de vie, voix off",
      m: "Un jardin avant / après d'un client (avec son accord), puis un téléphone qui ne sonne pas.",
      s: `Ce paysagiste signe des chantiers à 60 000 €. Et il cherche encore des clients.
On croit que les artisans n'ont pas d'argent. Chez mes clients paysagistes, un chantier commence à 5 000 €.
Leur problème, ce n'est pas le travail. Ils savent faire.
Leur problème, c'est le téléphone. Un mois, il sonne. Le mois d'après, plus rien. Parce qu'ils vivent du bouche-à-oreille.
Alors celui qui leur apporte des demandes de devis, ils le gardent.
C'est exactement ce que fait une agence d'acquisition. Pas de logo, pas de likes. Des clients.`,
      d: ["Même vidéo avec un couvreur, un cuisiniste ou une société de nettoyage", "Version carrousel : « Combien vaut un seul client pour… » (6 métiers)", "Première phrase en question : « Pourquoi un paysagiste à 60 000 € cherche encore des clients ? »"] },
    { k: "ATTENTION", t: "À 23 ans, j'étais directeur. Et je n'étais pas libre.", h: "Curiosité · modèle « Je croyais que ma vie irait mieux une fois que… » · 2,6 M de vues", c: MOI, p: "Salarié", f: "Face cam",
      m: "Toi face caméra, puis une photo de toi chez JD Sports.",
      s: `À 23 ans, j'étais directeur. Et je n'étais pas libre.
J'avais commencé en vendant des chaussures. Superviseur, manager, assistant directeur, puis directeur. 15 personnes dans mon équipe.
Sur le papier, j'avais réussi.
Mais quelqu'un d'autre décidait de mes horaires, de mes vacances et de mon salaire.
Je ne crache pas sur le salariat. J'y ai appris à vendre, à gérer et à former.
J'ai juste compris une chose : monter en grade, ce n'est pas la même chose qu'être libre.
Et toi, tu montes vers quoi ?`,
      d: ["Carrousel : « Ce que 4 promotions m'ont appris »", "Version étudiant : « J'ai commencé par un job étudiant »", "Réponse à un commentaire : « Mais directeur, c'est bien payé »"] },
    { k: "EXPERTISE", t: "Arrête de refaire ton logo. Aucun artisan ne te paiera pour ça.", h: "Erreur fréquente · modèle « Arrête de [pratique courante] » · 4,3 M de vues", c: MECA, p: "Étudiant", f: "Vue du dessus : feuille et stylo",
      m: "Tu dessines un logo, tu le barres, puis tu écris les trois choses à faire.",
      s: `Arrête de refaire ton logo. Aucun artisan ne te paiera pour ça.
C'est l'erreur classique au départ : trois semaines sur le logo, le site, les couleurs. Et zéro conversation avec un client.
Ça rassure, parce qu'on a l'impression d'avancer. En vrai, on se cache.
Un paysagiste ne te demande jamais ton logo. Il te demande une chose : « Tu peux me ramener des clients ? »
Alors fais dans cet ordre.
Un : choisis un métier et une zone.
Deux : écris ton offre en une phrase.
Trois : parle à un premier artisan cette semaine.
Le logo, tu le feras quand tu auras encaissé.`,
      d: ["Même chose avec le site internet, puis avec la carte de visite", "Jeu de rôle : un débutant montre son logo, l'artisan s'en fiche", "Carrousel : « 5 choses inutiles avant ton premier client »"] },
    { k: "EXPERTISE", t: "Un client te paie 4 000 €. Voilà où va chaque euro.", h: "Bénéfice concret · modèle « Imagine que quelqu'un a 1 000 $… » · 6 M de vues", c: MECA, p: "Entrepreneur", f: "Tableau blanc",
      m: "Tu écris 4 000 €, puis tu retires chaque dépense devant la caméra.",
      s: `Un client te paie 4 000 €. Voilà où va chaque euro.
Il achète 200 demandes de devis à 20 €. Ça fait 4 000 €. Et il paie avant que tu commences.
Avec cet argent, tu lances la pub. Sur un de mes comptes, 200 demandes coûtent 1 178 € de publicité.
4 000 moins 1 178, il reste 2 822 €.
Attention, ce n'est pas ton salaire. Tu retires tes outils, tes charges et tes impôts.
Et si la pub coûte plus cher que prévu, c'est ta marge qui baisse. C'est pour ça qu'on apprend à lire une campagne.
Mais tu vois le principe : c'est l'argent du client qui finance la pub. Pas le tien.`,
      d: ["Le même calcul au forfait mensuel", "« Et si la pub coûte deux fois plus cher ? » : refais le calcul", "Capture commentée du compte publicitaire, nom caché"] },
    { k: "PREUVE", t: "Ousman livrait pour Uber Eats. 59 jours plus tard, il avait son agence.", h: "Curiosité · modèle « Ce [profil] a construit [business] sans [ce qu'on attend] » · 0,8 M de vues", c: LUI, p: "Salarié", f: "Split screen : toi et ses captures",
      m: "Sa photo ou son message, puis son tableau de bord (avec son accord).",
      s: `Ousman livrait pour Uber Eats. 59 jours plus tard, il avait son agence.
Il est père de famille. Il n'avait jamais lancé une pub.
Il pensait [ce qu'il croyait et qui était faux].
Là où il bloquait : [ce qui le bloquait au départ].
On a changé [les 1 à 3 actions faites ensemble].
Aujourd'hui, son agence dépasse 10 000 € de chiffre d'affaires par mois. Du chiffre d'affaires, pas du bénéfice.
C'est son résultat à lui, pas une promesse pour toi.
Mais retiens ça : il ne lui manquait pas un talent. Il lui manquait un ordre à suivre.`,
      d: ["Son interview en 5 questions", "Un Reel sur sa croyance fausse [celle qu'il t'a dite]", "Carrousel : ses 59 jours, semaine par semaine [ses vraies étapes]"] },
    { k: "CONNEXION", t: "J'ai dépassé le million en e-commerce. Et il ne m'est rien resté.", h: "Curiosité · modèle « On a perdu [un gros bien] et… » · 3,5 M de vues", c: MOI, p: "Entrepreneur", f: "Face cam, un seul plan, sans musique",
      m: "Toi, posé, regard caméra. Aucune illustration.",
      s: `J'ai dépassé le million en e-commerce. Et il ne m'est rien resté.
Un million de chiffre d'affaires. Pas de bénéfice.
J'ai tout remis dans des formations, des accompagnements et des placements. Et une partie pour aider ma famille.
J'étais seul, et mal encadré. Personne pour me dire : garde une partie de côté.
Le jour où il n'est plus rien resté, [ce que tu as ressenti, en une phrase].
Aujourd'hui, je ne regrette pas. Ce que j'ai appris, personne ne peut me le reprendre.
Mais si j'avais eu quelqu'un à côté de moi, j'aurais gagné des années.`, end: "C'est quoi, l'erreur qui t'a coûté le plus cher ?",
      d: ["Story : « L'erreur d'argent que je ne refais plus »", "YouTube : l'histoire complète en 8 minutes", "Carrousel : « Chiffre d'affaires ou bénéfice : la différence qui m'a coûté cher »"] },
    { k: "CONVERSION", t: "Ne me dis pas que tu n'as pas d'argent pour la pub. Ce n'est pas toi qui la paies.", h: "Bénéfice concret · modèle « Ne me dis pas que [excuse] » · 2,5 M de vues", c: MECA, p: "Étudiant", f: "Réponse à un commentaire",
      m: "Le commentaire à l'écran, puis la flèche client → pack → pub.",
      s: `Ne me dis pas que tu n'as pas d'argent pour la pub. Ce n'est pas toi qui la paies.
C'est la phrase que je lis le plus : « Je n'ai pas de budget. »
Dans mon modèle, l'artisan achète son pack de demandes d'avance. Tu encaisses, puis tu lances la pub avec.
L'ordre, c'est : signer, encaisser, lancer.
Ceux qui se brûlent font l'inverse : ils paient la pub, et ils espèrent trouver un client après.
Tu as besoin de temps, d'un ordinateur et d'une méthode. Pas de milliers d'euros à avancer.
Tu es salarié ou étudiant, et tu veux voir si c'est fait pour toi ? Écris-moi GO en message.`,
      d: ["Jeu de rôle : le débutant et l'artisan qui paie d'avance", "Capture d'un pack payé, nom caché", "Première phrase en question : « Qui paie la pub, dans une agence ? »"] },
  ] },
  { theme: "Choisir une autre vie", items: [
    { k: "ATTENTION", t: "Tout le monde rêve de Bali. Moi, j'ai choisi Jakarta.", h: "Curiosité · ta propre vidéo « L'Indonésie ne s'arrête pas à Bali » · 71 000 vues sur ton TikTok", c: MOI, p: "Salarié", f: "Vlog, voix off",
      m: "Jakarta : tours, embouteillages, ton quartier, puis ton écran de travail.",
      s: `Tout le monde rêve de Bali. Moi, j'ai choisi Jakarta.
Bali, c'est beau pour les vacances. Mais moi, je ne suis pas en vacances. Je travaille ici.
Jakarta, c'est la capitale. Des tours, du bruit, des embouteillages. Et une vie simple une fois que tu connais ton quartier.
J'y ai trouvé [ta première vraie raison], et [ta deuxième vraie raison].
Mes clients, eux, sont en France. Ils veulent des demandes de devis. Ils ne me demandent jamais où est mon bureau.
Voilà ce que permet une agence d'acquisition : tu choisis ta ville, pas ton patron.`,
      d: ["« Bali ou Jakarta : le vrai match » (comparatif)", "Épisode 2 : une journée dans mon quartier", "Réponse aux questions des commentaires sur l'Indonésie"] },
    { k: "ATTENTION", t: "On te propose un CDI ou ton agence. Tu choisis quoi ?", h: "Curiosité · modèle « La banque te propose [A] et [B]. Tu choisis quoi ? » · 18,6 M de vues", c: LUI, p: "Salarié", f: "Comparatif X ou Y",
      m: "Deux colonnes à l'écran que tu remplis en parlant.",
      s: `On te propose un CDI ou ton agence. Tu choisis quoi ?
Le CDI : un salaire qui tombe tous les mois, des congés payés, et un chef.
L'agence : aucun salaire garanti, des mois durs, et tes propres clients.
Présenté comme ça, le CDI gagne. Et c'est normal d'avoir peur.
Sauf que la vraie question est mal posée. Tu n'es pas obligé de choisir.
Tu gardes ton CDI. Tu lances ton agence le soir, avec un seul client. Et tu décides après, avec des chiffres.
Quitter son travail sans client, ce n'est pas du courage. C'est un pari.
Alors : CDI, agence, ou les deux ?`,
      d: ["Version étudiant : « Un master ou une agence ? »", "« Freelance ou agence ? »", "Micro-trottoir avec la même question"] },
    { k: "EXPERTISE", t: "Une agence compte ses clics. L'autre compte ses devis. Laquelle garde ses clients ?", h: "Curiosité · modèle « Lui fait [A], lui fait seulement [B]. Qui progresse le plus ? » · 33,9 M de vues", c: MECA, p: "Entrepreneur", f: "Split screen Miro",
      m: "Deux tableaux de bord côte à côte : clics d'un côté, demandes qualifiées de l'autre.",
      s: `Une agence compte ses clics. L'autre compte ses devis. Laquelle garde ses clients ?
La première envoie un rapport : 3 000 clics, 50 000 vues. L'artisan regarde, il ne comprend pas, et il arrête.
La deuxième envoie une phrase : « Ce mois-ci, tu as reçu 40 demandes de devis. Voilà ce que chacune t'a coûté. »
Un clic ne paie pas les factures. Une demande qualifiée, oui, si l'artisan la rappelle.
Donc regarde un seul chiffre en premier : le coût par demande qualifiée. Une personne dans la bonne zone, avec un vrai projet, qui a laissé son numéro.
Le reste sert à comprendre. Ce chiffre-là sert à décider.`,
      d: ["« 3 chiffres à ne jamais montrer à un artisan »", "Lecture d'un vrai compte à l'écran, nom caché", "Carrousel : lead, demande qualifiée, client signé"] },
    { k: "EXPERTISE", t: "Quoi qu'on te dise, la pub ne fait pas tout. Ce coup de fil, si.", h: "Erreur fréquente · modèle « Quoi qu'on te dise, [ceci] compte » · 4 M de vues", c: MECA, p: "Entrepreneur", f: "Jeu de rôle",
      m: "Un téléphone qui affiche une demande. Version 1 : rappel tout de suite. Version 2 : rappel trois jours après.",
      s: `Quoi qu'on te dise, la pub ne fait pas tout. Ce coup de fil, si.
Une personne demande un devis à 14 h. À ce moment-là, elle a son jardin en tête.
L'artisan qui rappelle dans la foulée tombe sur quelqu'un d'intéressé.
Celui qui rappelle trois jours après entend : « Ah oui… j'ai déjà trouvé. »
Même pub, même personne. Un chantier d'un côté, rien de l'autre.
Et devine à qui il va dire que les leads sont mauvais ? À toi.
Alors avant de lancer la pub, règle ça avec ton client : qui rappelle, à quelle heure, et quoi dire.
C'est dix minutes de discussion qui sauvent ton contrat.`,
      d: ["Le message exact à envoyer au client avant de lancer", "« Tes leads sont mauvais » : comment répondre", "Capture : heure de la demande et heure du rappel"] },
    { k: "PREUVE", t: "Regarde ce téléphone. Une demande de devis vient d'arriver, et je n'ai appelé personne.", h: "Curiosité · modèle « Regarde ça. [réaction] » · 10,6 M de vues", c: MECA, p: "Salarié", f: "Écran commenté",
      m: "La vraie notification, puis la fiche avec nom, adresse et numéro floutés.",
      s: `Regarde ce téléphone. Une demande de devis vient d'arriver, et je n'ai appelé personne.
La personne a vu une pub. Elle a cliqué. Elle a répondu à quelques questions : son projet, sa ville, son délai.
Là, tu vois sa réponse : [type de projet et ville de cette demande].
Cette fiche part directement chez mon client. C'est lui qui rappelle, et c'est lui qui signe.
Moi, je ne vends pas de jardin. Je vends cette fiche.
Pas de démarchage à froid, pas de porte-à-porte. Une pub, un formulaire qui trie, une demande.
C'est ça, le métier. Le reste, c'est du réglage.`,
      d: ["Le parcours complet filmé, de la pub à la fiche", "« Les 4 questions de mon formulaire »", "La même scène avec un client du nettoyage"] },
    { k: "CONNEXION", t: "Je viens d'une famille chrétienne. Un jour, je leur ai dit que j'étais musulman.", h: "Curiosité · modèle « [Un jour], j'ai [acte fort] » · 5,9 M de vues", c: MOI, p: "Salarié", f: "Face cam",
      m: "Toi, calme. Une photo de famille seulement si tout le monde est d'accord.",
      s: `Je viens d'une famille chrétienne. Un jour, je leur ai dit que j'étais musulman.
Ce n'était pas simple.
[Ce que ta famille a répondu, avec tes mots.]
Avec le temps, on m'a accepté.
Ce jour-là, j'ai appris quelque chose qui me sert encore. Tu peux aimer les gens, et choisir ta route quand même.
Ensuite, je suis parti vivre à Jakarta.
On attend souvent que tout le monde soit d'accord avant de bouger. Moi, si j'avais attendu, je serais encore au même endroit.`, end: "Tu as déjà fait un choix que tes proches n'ont pas compris ?",
      d: ["La hijra : ce que j'ai préparé avant de partir", "Story questions-réponses sur la conversion", "« Ce que ma mère m'a dit » [sa vraie phrase, avec son accord]"] },
    { k: "CONVERSION", t: "Tu ne sais pas vendre ? Lis ces trois questions à voix haute.", h: "Bénéfice concret · modèle « Si tu devais [action] maintenant, tu y arriverais sans [habitude] ? » · 0,3 M de vues", c: LUI, p: "Étudiant", f: "Jeu de rôle, texte à l'écran",
      m: "Les trois questions affichées une par une, et la réponse de l'artisan.",
      s: `Tu ne sais pas vendre ? Lis ces trois questions à voix haute.
Un : « Tes clients viennent d'où, aujourd'hui ? »
Deux : « Un chantier te rapporte combien, en moyenne ? »
Trois : « Si tu avais dix demandes de plus par mois, tu pourrais les prendre ? »
Tu viens de mener la moitié d'un appel de vente. Tu n'as rien promis, et tu n'as forcé personne.
Vendre, ce n'est pas bien parler. C'est poser les bonnes questions, et écouter.
C'est pour ça que mes élèves ont un script. Ils ne l'inventent pas, ils le suivent.
Tu veux savoir si ce métier est pour toi ? Écris-moi GO en message.`,
      d: ["L'appel complet joué à deux", "Document à offrir : « Le script des 3 questions »", "« Je suis timide » : la même réponse, autre angle"] },
  ] },
  { theme: "Ce qu'on ne t'apprend pas", items: [
    { k: "ATTENTION", t: "J'ai confié ma journée de travail à une IA. Voilà ce qu'elle a raté.", h: "Curiosité · modèle « Il a confié toute sa vie à une IA » · 1,4 M de vues", c: MECA, p: "Entrepreneur", f: "Écran commenté",
      m: "Tes agents IA au travail, puis une erreur entourée en rouge.",
      s: `J'ai confié ma journée de travail à une IA. Voilà ce qu'elle a raté.
Le matin, je lui ai demandé d'écrire trois pubs pour un paysagiste. En [durée réelle], c'était fait.
Ensuite, elle a trié les réponses et préparé un rapport client. Propre.
Et puis, il y a eu ça : [la vraie erreur que ton agent a faite].
Si je n'avais pas relu, c'est parti chez le client.
L'IA travaille vite. Mais elle ne connaît pas ton client, et elle ne s'excuse pas à ta place.
Dans mon agence, elle fait une grande partie du travail. Moi, je décide et je vérifie.
Celui qui apprend ça maintenant prend de l'avance.`,
      d: ["Série : « Jour 2, je lui confie mes messages »", "Avant / après : une pub écrite par l'IA, puis corrigée", "« Les 3 choses que je relis toujours »"] },
    { k: "ATTENTION", t: "J'avais tous les diplômes. Voilà la chose qu'on ne m'a jamais dite.", h: "Curiosité · modèle « Ce que j'aurais voulu savoir à [âge] » · 19,1 M de vues", c: MOI, p: "Étudiant", f: "Face cam en marchant",
      m: "Toi dans la rue, puis un tas de lettres de refus reconstitué.",
      s: `J'avais tous les diplômes. Voilà la chose qu'on ne m'a jamais dite.
J'ai cherché du travail. Non. Non. Non.
Je croyais que le diplôme ouvrait la porte. En fait, il prouve que tu sais apprendre. Il ne prouve pas que tu sais rapporter quelque chose à quelqu'un.
Et une entreprise paie pour ça.
J'ai fini par vendre des chaussures en Belgique. C'est là que j'ai appris à parler aux gens, à comprendre ce qu'ils veulent et à conclure.
Cette compétence, je m'en sers encore tous les jours.
Garde tes études si tu y es. Mais apprends à vendre à côté.`,
      d: ["Carrousel : « Ce que l'école m'a appris, ce que la vente m'a appris »", "Version parent : « Ton enfant a un master et pas de travail ? »", "Réponse à un commentaire : « Donc les études ne servent à rien ? »"] },
    { k: "ATTENTION", t: "Combien gagne vraiment quelqu'un qui nettoie des canapés ?", h: "Curiosité · modèle « Ce [métier] gagne [montant] en [durée] » · 6,2 M de vues", c: MECA, p: "Salarié", f: "Vue du dessus : calcul sur feuille",
      m: "Un canapé avant / après, puis le calcul au stylo.",
      s: `Combien gagne vraiment quelqu'un qui nettoie des canapés ?
On fait le calcul avec un vrai client. Un canapé, c'est [prix moyen d'une prestation].
Il en fait [nombre] par jour, [nombre] jours par semaine.
Ça donne [total] de chiffre d'affaires par mois. On enlève les produits, l'essence, les charges : il reste [montant].
Surpris ?
Et son seul vrai problème, c'est de remplir son agenda.
Ces métiers ne font rêver personne. Mais ils ont besoin de clients toutes les semaines.
Dis-moi en commentaire le prochain métier que je calcule.`,
      d: ["Série : serrurier, paysagiste, couvreur, cuisiniste", "« Le métier le plus rentable que j'ai vu »", "Le même calcul face à un salaire de cadre"] },
    { k: "EXPERTISE", t: "Alerte : ces 10 erreurs tuent ton agence avant ton premier client.", h: "Erreur fréquente · modèle « Alerte rouge. Ne fais pas [ça] » · 2,1 M de vues", c: LUI, p: "Étudiant", f: "Carrousel, 12 slides",
      m: "Une erreur par slide : l'erreur en grand, le bon geste en dessous.",
      s: `Slide 1 : 10 erreurs qui tuent une agence avant son premier client.
Slide 2 : Viser tout le monde → un métier, une zone.
Slide 3 : Refaire son logo → parler à un artisan.
Slide 4 : Payer la pub avant d'encaisser → encaisser d'abord.
Slide 5 : Vendre « de la gestion de pub » → vendre des demandes de devis.
Slide 6 : Baisser son prix au premier « hmm » → poser une question.
Slide 7 : Parler de soi en appel → écouter.
Slide 8 : Envoyer des contacts sans les trier → un formulaire qui qualifie.
Slide 9 : Ne pas vérifier que le client rappelle → un rendez-vous chaque semaine.
Slide 10 : Couper la pub au bout de deux jours → attendre assez de données.
Slide 11 : Changer de méthode toutes les deux semaines → finir celle-là.
Slide 12 : Laquelle tu fais en ce moment ?`,
      d: ["10 vidéos courtes, une par erreur", "Vidéo longue YouTube avec un exemple par erreur", "Story sondage : « Laquelle tu fais ? »"] },
    { k: "PREUVE", t: "5 000 € en moins de 30 jours. Voilà la première chose que Khaled a faite.", h: "Bénéfice concret · modèle « Ces gens ont fait [montant] juste avec [méthode], tu vas voir pourquoi » · 4,1 M de vues", c: LUI, p: "Salarié", f: "Capture commentée",
      m: "La capture de Khaled (avec son accord), puis ses étapes une par une.",
      s: `5 000 € en moins de 30 jours. Voilà la première chose que Khaled a faite.
Au départ, il était [sa situation de départ]. Il pensait [ce qu'il croyait et qui était faux].
La première chose : [sa vraie première action].
Ensuite : [sa deuxième action].
Résultat, 5 000 € de chiffre d'affaires en moins de 30 jours, avec sa propre agence.
C'est son cas. Un autre mettra plus de temps, et certains n'iront pas au bout.
Mais ceux qui avancent ont tous un point commun : ils commencent par un client, pas par un logo.`,
      d: ["L'appel avec Khaled, en extrait", "« Ce que Khaled a failli abandonner » [le vrai moment]", "Story : son message, avec une phrase de contexte"] },
    { k: "CONNEXION", t: "Il est 9 h 45 à Jakarta. Je te montre tout jusqu'à ce que je ferme l'ordinateur.", h: "Curiosité · modèle « Là, il est [heure]. On fait [ça] jusqu'à [heure] » · 1,5 M de vues", c: MOI, p: "Salarié", f: "Vlog avec voix off",
      m: "Réveil, salle de sport, tournage, écran client, dîner. L'heure affichée à chaque plan.",
      s: `Il est 9 h 45 à Jakarta. Je te montre tout jusqu'à ce que je ferme l'ordinateur.
10 h 30, la salle.
12 h 30, je tourne mes vidéos.
L'après-midi, la France se réveille. Je regarde les campagnes de mes clients et je réponds à mes élèves.
Aujourd'hui, il y a eu un problème : [le vrai problème du jour].
Je l'ai réglé comme ça : [ce que tu as fait].
20 h, je prépare demain.
Ce n'est pas une vie de rêve tous les jours. Mais c'est la mienne, et c'est moi qui l'ai choisie.`, end: "Tu changes quoi en premier dans ta journée ?",
      d: ["La même journée quand tout va mal", "« Ma journée quand j'étais directeur, ma journée aujourd'hui »", "Version 15 secondes, sans voix, avec les heures à l'écran"] },
    { k: "CONVERSION", t: "« Prouve-moi que tu le fais encore. » D'accord, voilà mon écran.", h: "Curiosité · modèle « On m'a dit : prouve-moi que ça marche. Très bien. » · 4,5 M de vues", c: MOI, p: "Entrepreneur", f: "Réponse à un commentaire, écran filmé",
      m: "Ton écran Meta Elite du jour, date visible, noms des clients cachés.",
      s: `« Prouve-moi que tu le fais encore. » D'accord, voilà mon écran.
Aujourd'hui, on est le [date du tournage]. Ça, ce sont les campagnes de mon agence, Meta Elite.
Celle-ci marche bien : [coût par demande]. Celle-là, non : [coût par demande]. Je la corrige cet après-midi.
Je te montre les deux, parce que c'est ça, la réalité.
Tu as raison de te méfier. Beaucoup de gens vendent une méthode qu'ils n'utilisent plus.
Moi, ce que j'enseigne le soir, je l'ai fait le matin pour mes clients.
Tu as une question avant de te lancer ? Écris-moi GO en message, et on regarde ta situation.`,
      d: ["Série hebdomadaire : « Mon écran du lundi »", "« La campagne que j'ai ratée cette semaine »", "Live de 20 minutes sur un compte"] },
  ] },
  { theme: "Simple, mais pas facile", items: [
    { k: "ATTENTION", t: "Le business le plus ennuyeux que je connais est aussi le plus solide.", h: "Curiosité · modèle « Ça paraît contre-intuitif, mais… » · 2,1 M de vues", c: MECA, p: "Entrepreneur", f: "Texte sur images de vie",
      m: "Des images de chantier : tondeuse, toiture, camion. Puis ton ordinateur.",
      s: `Le business le plus ennuyeux que je connais est aussi le plus solide.
Pas de crypto. Pas de marque de vêtements. Pas de vidéo virale à espérer.
Tu aides des artisans à trouver des clients. C'est tout.
Personne n'en parle en soirée. Mais une toiture qui fuit, ça n'attend pas la prochaine mode.
Tu vends un service réel. Tu es payé pour un résultat livré. Et si tu fais bien ton travail, le client reprend un pack.
J'ai fait les sneakers. J'ai fait l'e-commerce. C'était plus excitant.
Celui-là, je le fais depuis six ans.
L'ennui, parfois, c'est juste un autre mot pour stable.`,
      d: ["Comparatif : e-commerce ou agence d'acquisition", "« Est-ce que c'est halal ? » : ta réponse et ta source [SOURCE]", "Classement : 5 business, du plus excitant au plus solide"] },
    { k: "ATTENTION", t: "Voilà ce que me coûte vraiment un mois à Jakarta.", h: "Bénéfice concret · modèle « Voilà pourquoi on accepte de payer [montant] » · 0,9 M de vues, et ton public aime tes vidéos sur l'Indonésie", c: MOI, p: "Salarié", f: "Vue du dessus : liste au stylo",
      m: "Une feuille, chaque dépense écrite à la main, et un plan de chaque lieu.",
      s: `Voilà ce que me coûte vraiment un mois à Jakarta.
Le logement : [montant].
Manger : [montant]. Dehors, un repas simple coûte [prix].
Le transport : [montant].
Le visa et l'administratif, que tout le monde oublie : [montant].
Total : [total].
Est-ce que c'est moins cher que la France ? [ta réponse honnête].
Mais ne pars pas parce que c'est moins cher. Pars quand ton revenu ne dépend plus de l'endroit où tu es.
C'est ça que j'ai construit en premier. Le billet d'avion est venu après.`,
      d: ["Même vidéo : « Paris ou Jakarta, avec le même budget »", "« Les 3 frais que personne ne t'annonce »", "Carrousel à enregistrer avec tous les montants"] },
    { k: "EXPERTISE", t: "Tu achètes des likes, ou tu achètes des clients ?", h: "Erreur fréquente · modèle « Tu achètes [A], ou tu achètes [B] ? » · 3,8 M de vues", c: MECA, p: "Entrepreneur", f: "Tableau blanc",
      m: "Trois cercles : vue, demande, client. Tu passes de l'un à l'autre.",
      s: `Tu achètes des likes, ou tu achètes des clients ?
Beaucoup de débutants vendent « de la visibilité ». Le client paie une fois, puis il part. Parce que la visibilité ne se dépose pas à la banque.
Retiens trois mots.
Un lead, c'est quelqu'un qui laisse son contact.
Une demande qualifiée, c'est quelqu'un dans la bonne zone, avec un vrai projet.
Un client, c'est quelqu'un qui a signé.
Ton travail, c'est la demande qualifiée. La signature, c'est le travail de l'artisan.
Dis-le clairement dès le premier appel. Tu évites la moitié des disputes.`,
      d: ["Jeu de rôle : l'artisan qui croit que tu garantis les signatures", "Carrousel : les 3 mots, un exemple par métier", "« La phrase que je dis à chaque nouveau client »"] },
    { k: "EXPERTISE", t: "Regarde cette feuille. En 4 cases, tu sais si ta niche est bonne.", h: "Bénéfice concret · modèle « Regarde ça. Voilà comment [résultat] en [X] étapes » · 1,1 M de vues", c: MECA, p: "Étudiant", f: "Vue du dessus : grille remplie en direct",
      m: "Quatre cases dessinées, remplies avec l'exemple du paysagiste.",
      s: `Regarde cette feuille. En 4 cases, tu sais si ta niche est bonne.
Case 1 : combien rapporte un client ? Pour un paysagiste, un chantier commence à 5 000 €. On valide.
Case 2 : est-ce qu'il en cherche toute l'année ? S'il est complet pour deux ans, passe au suivant.
Case 3 : est-ce que ses clients décident vite ? Une fuite, oui. Une maison à construire, beaucoup moins.
Case 4 : est-ce que tu peux lui parler cette semaine ? Si tu ne connais personne et que tu ne trouves pas son numéro, c'est non.
Quatre oui, tu fonces. Deux non, tu changes de métier.
Fais-le ce soir avec trois métiers. Ça prend dix minutes.`,
      d: ["Document à offrir : la grille vierge", "« Je remplis la grille avec ta niche » (commentaires)", "Une niche qui a l'air bonne et qui ne l'est pas"] },
    { k: "PREUVE", t: "Younes était bloqué à 3 000 € par mois. Il lui a fallu 39 jours pour débloquer.", h: "Curiosité · modèle « [Durée] plus tard, j'ai… » · 5,9 M de vues", c: LUI, p: "Entrepreneur", f: "Split screen Miro",
      m: "Une frise de 39 jours, ses vraies étapes posées dessus.",
      s: `Younes était bloqué à 3 000 € par mois. Il lui a fallu 39 jours pour débloquer.
Il avait déjà un business. Et ça ne montait plus.
Il croyait [ce qu'il pensait devoir faire]. En fait, [ce qui bloquait vraiment].
On a changé [la première chose], puis [la deuxième].
39 jours plus tard, il dépassait 8 000 € par mois [à préciser : chiffre d'affaires ou bénéfice].
C'est son histoire. La tienne aura un autre rythme.
La leçon, c'est que quand tu stagnes, ce n'est pas toujours un manque d'effort. C'est souvent un mauvais ordre.`,
      d: ["Reel sur sa croyance fausse [celle qu'il t'a dite]", "Son interview, 5 questions", "Carrousel : « Bloqué au même revenu ? Vérifie ces 5 points »"] },
    { k: "CONNEXION", t: "Dans toute l'Europe, ils en prenaient six. J'étais sûr que ce ne serait pas moi.", h: "Curiosité · modèle « Depuis mes [âge] ans, je me demandais si… » · 4,6 M de vues", c: MOI, p: "Étudiant", f: "Face cam et photos d'archives",
      m: "Tes photos de l'époque JD Sports. Cache le visage des collègues.",
      s: `Dans toute l'Europe, ils en prenaient six. J'étais sûr que ce ne serait pas moi.
La JD Sports Academy. Six personnes sélectionnées. Moi, j'étais entré en vendant des chaussures.
Dans ma tête, c'était impossible. C'était pour les autres.
Et j'en ai fait partie.
Ce jour-là, j'ai compris que je m'étais dit non tout seul, avant que quelqu'un me réponde.
Je vois la même chose chez beaucoup de gens qui m'écrivent.`, end: "Tu t'es déjà dit non avant même d'essayer ?",
      d: ["« Les 3 fois où je me suis dit non tout seul »", "Version texte sur photo de l'époque", "Story : « Raconte-moi le truc que tu n'oses pas faire »"] },
    { k: "CONVERSION", t: "Tu paierais 20 € pour parler à quelqu'un qui veut un jardin à 5 000 € ?", h: "Bénéfice concret · modèle « Tu paierais [prix] pour avoir [accès] ? » · 0,4 M de vues", c: MECA, p: "Salarié", f: "Vue du dessus : deux billets et un calcul",
      m: "20 € posés à gauche, une photo de jardin à droite.",
      s: `Tu paierais 20 € pour parler à quelqu'un qui veut un jardin à 5 000 € ?
Un artisan, lui, dit oui.
On me demande souvent : « Pourquoi il paierait pour un simple contact ? » Fais le calcul.
200 demandes, ça lui coûte 4 000 €. Un seul chantier à 5 000 €, et le pack est couvert en chiffre d'affaires. S'il en signe plusieurs, il revient.
S'il n'en signe aucun, il ne reprend pas. Et il a raison. C'est pour ça qu'on trie les demandes, et qu'on vérifie qu'il rappelle.
Tu ne vends pas du vent. Tu vends une occasion de travailler.
Tu veux apprendre à monter ça ? Écris-moi GO en message.`,
      d: ["Le même calcul pour un cuisiniste et un serrurier", "Un artisan répond lui-même à la question [avec son accord]", "Première phrase : « Pourquoi un artisan paie pour un numéro de téléphone »"] },
  ] },
  { theme: "Ceux qui avancent", items: [
    { k: "ATTENTION", t: "Tout le monde veut quitter son travail. Personne ne veut faire ça avant.", h: "Erreur fréquente · modèle « Tout le monde veut [A], personne ne veut [B] » · 0,6 M de vues", c: LUI, p: "Salarié", f: "Face cam",
      m: "Toi, plan serré. « 1 client » s'affiche en gros au milieu.",
      s: `Tout le monde veut quitter son travail. Personne ne veut faire ça avant.
Trouver un client. Un seul. Pendant que le salaire tombe encore.
C'est moins sexy qu'une lettre de démission. Tu rentres fatigué, et tu travailles encore une heure.
Mais regarde ce que ça change. Le jour où tu pars, tu ne sautes pas dans le vide. Tu as déjà quelqu'un qui te paie.
Celui qui démissionne d'abord cherche des clients avec la peur au ventre. Et ça s'entend au téléphone.
Garde ton travail. Trouve ton premier client. Ensuite, on parle de liberté.`,
      d: ["« Une heure le soir : je fais quoi, dans quel ordre ? »", "Version étudiant : « avant la fin de tes études »", "Jeu de rôle : l'appel avec la peur, l'appel sans la peur"] },
    { k: "ATTENTION", t: "Les agences doivent-elles avoir peur de l'IA ? La plupart, oui.", h: "Curiosité · modèle « Est-ce que les [métier] doivent s'inquiéter ? » · 2,3 M de vues", c: MECA, p: "Entrepreneur", f: "Réaction à une vidéo",
      m: "Une démonstration d'IA à l'écran, puis toi qui réponds.",
      s: `Les agences doivent-elles avoir peur de l'IA ? La plupart, oui.
Celles qui vendent des textes, des visuels et des rapports. Une IA fait ça en quelques minutes.
Si ton client peut le faire lui-même, il arrête de te payer.
Mais il y a une chose qu'il n'achète pas à une IA : quelqu'un qui répond du résultat.
Mon client paysagiste ne veut pas un outil. Il est sur un chantier, les mains dans la terre. Il veut des demandes de devis.
Moi, j'utilise l'IA tous les jours. Elle travaille pour moi, pas à ma place.
La question, ce n'est pas « l'IA ou toi ». C'est : tu vends une tâche, ou un résultat ?`,
      d: ["« 5 tâches que l'IA fait déjà dans mon agence »", "Duo avec une vidéo qui annonce la fin des agences", "Version étudiant : « Quel métier apprendre maintenant ? »"] },
    { k: "EXPERTISE", t: "L'erreur qui coûte le plus cher en pub : couper trop tôt.", h: "Erreur fréquente · modèle « L'erreur avec [sujet], c'est… » · 2,6 M de vues", c: MECA, p: "Étudiant", f: "Écran commenté",
      m: "La courbe d'une campagne, avec le jour où tu aurais coupé.",
      s: `L'erreur qui coûte le plus cher en pub : couper trop tôt.
Premier jour, zéro demande. Deuxième jour, une seule. Tu paniques, et tu changes tout.
Le problème, c'est qu'à chaque gros changement, tu repars presque à zéro. La pub n'a jamais le temps d'apprendre.
Moi, je décide avant de lancer : combien je suis prêt à dépenser, et à partir de quel chiffre j'arrête.
Je l'écris. Et tant que je n'y suis pas, je ne touche à rien.
Si je dépasse la limite sans demande qualifiée, je coupe, sans émotion.
La règle protège ton argent. Et surtout, elle te protège de toi.`,
      d: ["Lecture en direct d'une campagne qui démarre mal", "« Les 3 seuls cas où je coupe tout de suite »", "Modèle à copier : ma règle d'arrêt en 2 lignes"] },
    { k: "EXPERTISE", t: "Au lead ou au forfait : tu te fais payer comment ?", h: "Curiosité · modèle « Tu fais [activité] avec ou sans [variable] ? » · 8,9 M de vues", c: MECA, p: "Entrepreneur", f: "Comparatif X ou Y",
      m: "Deux colonnes, puis une flèche qui va de l'une à l'autre.",
      s: `Au lead ou au forfait : tu te fais payer comment ?
Au lead, le client achète un nombre de demandes. Il sait ce qu'il reçoit. C'est facile à accepter quand il ne te connaît pas.
L'inconvénient : si la pub coûte plus cher, c'est toi qui absorbes.
Au forfait, il te paie chaque mois. C'est plus stable pour toi. Mais il doit déjà te faire confiance.
Alors ne choisis pas. Mets-les dans l'ordre.
Le lead pour entrer. Tu prouves. Et quand le client est content, tu proposes le forfait.
Un inconnu achète un essai. Un client satisfait achète la tranquillité.`,
      d: ["La phrase exacte pour passer un client au forfait", "Carrousel : avantages et inconvénients, sans cacher les risques", "Deux vraies factures côte à côte, noms cachés"] },
    { k: "PREUVE", t: "Un paysagiste de Martinique vient de m'annoncer 39 % de chiffre d'affaires en plus.", h: "Curiosité · modèle « Un ami a [business], et il vient de m'écrire que… » · 7,6 M de vues", c: MECA, p: "Entrepreneur", f: "Capture commentée",
      m: "Son avis ou son message, nom caché s'il préfère, puis ses demandes reçues.",
      s: `Un paysagiste de Martinique vient de m'annoncer 39 % de chiffre d'affaires en plus.
Au départ, [d'où venaient ses clients avant toi].
Il pensait [ce qu'il croyait sur la pub].
On a fait simple : une zone, une offre, un formulaire qui trie.
Il a reçu une quarantaine de demandes de devis. Et il a rappelé les gens.
Dix semaines plus tard, il m'annonce ce chiffre.
Ce n'est pas que ma pub. C'est ma pub, et son travail à lui.
Un bon client, ça compte autant qu'une bonne campagne.`,
      d: ["Le client raconte lui-même, en vocal ou en vidéo", "« Pourquoi j'ai refusé un client cette année » [ta vraie raison]", "Carrousel : ses dix semaines, étape par étape"] },
    { k: "CONNEXION", t: "Je croyais aimer l'argent. En fait, j'aimais autre chose.", h: "Curiosité · modèle « Je croyais vraiment que… » · 2,6 M de vues", c: MOI, p: "Étudiant", f: "Texte sur image de vie, voix off",
      m: "Des images de sneakers, puis toi en appel avec un élève (flouté).",
      s: `Je croyais aimer l'argent. En fait, j'aimais autre chose.
À l'époque, je revendais des sneakers. Ça marchait bien.
Et des gens ont commencé à me demander comment je faisais. Alors je leur ai montré.
Et ça me plaisait plus que les ventes. Voir quelqu'un réussir sa première paire.
Avec l'e-commerce, pareil. Ce que je préférais, c'était former les gens et faire la pub.
On te dit de chercher ta passion. Moi, je l'avais sous les yeux, et je la trouvais trop simple.`, end: "Qu'est-ce que les gens viennent toujours te demander ?",
      d: ["« Les 4 business que j'ai faits, et ce que chacun m'a appris »", "Extrait d'un appel où un élève comprend quelque chose", "Story : « Vous venez me voir pour quoi ? »"] },
    { k: "CONVERSION", t: "Livreur, entrepreneur bloqué ou débutant total : lequel des trois es-tu ?", h: "Curiosité · modèle « Tu as [situation A] ou [situation B] ? » · 1,7 M de vues", c: LUI, p: "Salarié", f: "Split screen, trois cartes",
      m: "Trois cartes : Ousman, Younes, Morgan. Chacune s'allume à son tour.",
      s: `Livreur, entrepreneur bloqué ou débutant total : lequel des trois es-tu ?
Tu me dis : « Ça marche pour toi, pas pour moi. » Alors oublie-moi deux minutes.
Ousman livrait pour Uber Eats. Il est père de famille.
Younes avait un business bloqué à 3 000 € par mois.
Morgan n'avait jamais lancé une pub. Sept semaines plus tard, il avait fait plus de 6 000 € [à préciser : chiffre d'affaires ou bénéfice].
Trois départs différents. Le même ordre à suivre.
Je ne te promets pas leur résultat. Il dépend de ton travail et de ton marché.
Mais ne me dis plus que tu es trop différent. Écris-moi GO, et dis-moi lequel des trois te ressemble.`,
      d: ["Une vidéo par profil, avec la même trame", "Réponse à « Je suis trop vieux », puis à « Je suis trop jeune »", "Carrousel : les 3 profils, et par où chacun commence"] },
  ] },
  { theme: "La décision", items: [
    { k: "ATTENTION", t: "Personne ne te dit ça avant de partir vivre en Indonésie.", h: "Curiosité · ta propre vidéo « Pourquoi j'ai choisi l'Indonésie » · 4 600 vues sur ton TikTok", c: MOI, p: "Salarié", f: "Vlog face cam dans la rue",
      m: "Toi dehors à Jakarta, un plan pour chaque point.",
      s: `Personne ne te dit ça avant de partir vivre en Indonésie.
Un : [une vraie difficulté administrative que tu as vécue].
Deux : [une chose sur la vie quotidienne qui t'a surpris].
Trois : la famille est loin. Et ça, aucun prix ne le compense.
Je ne dis pas ça pour te décourager. Moi, je referais le même choix.
Mais prépare une chose avant ton billet : un revenu qui te suit.
Sans ça, tu n'es pas expatrié. Tu es en vacances, avec une date de fin.`,
      d: ["Une vidéo complète par point", "« Ce que je ne regrette pas du tout »", "Réponses aux questions : visa, langue, école, sécurité"] },
    { k: "ATTENTION", t: "Personne ne perd autant d'argent qu'un artisan qui ne décroche pas.", h: "Erreur fréquente · modèle « Personne n'a [raté] plus fort que [exemple] » · 17,8 M de vues", c: MECA, p: "Entrepreneur", f: "Jeu de rôle, sans parole au début",
      m: "Un téléphone qui vibre sur un chantier, l'appel manqué, puis le client qui appelle le voisin.",
      s: `Personne ne perd autant d'argent qu'un artisan qui ne décroche pas.
Il est sur une échelle. Le téléphone vibre. Il se dit : je rappelle ce soir.
Le soir, il est fatigué. Il oublie.
Au bout du fil, il y avait un chantier à [montant d'un vrai chantier]. La personne a appelé le suivant sur la liste.
Il ne le saura jamais. Et il dira que les affaires sont calmes.
Ce n'est pas de la paresse. Il est tout seul, et il fait déjà dix métiers.
Il lui faut quelqu'un qui amène les demandes, et un système pour ne plus en perdre.
Voilà un problème simple qu'on peut apprendre à résoudre.`,
      d: ["La même scène chez un serrurier de nuit", "« Combien coûte un appel manqué ? » : le calcul", "Démonstration : un message automatique après un appel manqué"] },
    { k: "ATTENTION", t: "Si tu regardes l'heure toutes les dix minutes au travail, écoute ça.", h: "Curiosité · modèle « Si tu [comportement], c'est le signe de… » · 5,4 M de vues", c: LUI, p: "Salarié", f: "Texte sur image de vie",
      m: "Une horloge de bureau, un open space, un trajet en métro. Puis toi.",
      s: `Si tu regardes l'heure toutes les dix minutes au travail, écoute ça.
Tu n'es pas paresseux. Quand quelque chose te plaît, tu ne vois pas le temps passer.
Tu es peut-être juste au mauvais endroit.
Je ne vais pas te dire de tout plaquer lundi. J'ai été salarié, je sais que le loyer n'attend pas.
Fais plus simple. Ce soir, prends une heure. Apprends une compétence que quelqu'un peut te payer. Pas dix. Une.
Refais-le demain.
Dans trois mois, tu regarderas peut-être encore l'heure au travail. Mais tu sauras pourquoi tu attends 18 h.`,
      d: ["« 3 compétences qu'un artisan paie dès maintenant »", "Avant / après : ta vie en magasin, ta vie aujourd'hui", "Version dimanche soir : « Si le dimanche soir te pèse… »"] },
    { k: "EXPERTISE", t: "Si je repartais de zéro demain, voilà mes 5 premières étapes.", h: "Bénéfice concret · modèle « Si on devait recommencer de zéro, voilà ce qu'on ferait » · 0,1 M de vues", c: MECA, p: "Étudiant", f: "Tableau blanc",
      m: "Les 5 étapes écrites une par une, avec une flèche entre chaque.",
      s: `Si je repartais de zéro demain, voilà mes 5 premières étapes.
Pas de réseau, pas de budget, pas de client.
Un, les bases : comprendre ce qu'un artisan achète vraiment.
Deux, la niche et l'offre : un métier, une zone, une phrase.
Trois, la machine à leads : une pub, un formulaire qui trie, une fiche qui arrive.
Quatre, la vente : trois questions, un prix, un paiement d'avance.
Cinq, le développement : garder ce client avant d'en chercher dix.
Regarde l'ordre. La plupart commencent par la trois. Ils ont une belle pub, et personne à qui la vendre.
L'ordre fait la moitié du travail.`,
      d: ["Une vidéo par étape", "Vidéo longue YouTube : les 5 étapes en détail", "Story sondage : « Tu en es à quelle étape ? »"] },
    { k: "PREUVE", t: "C'est la même pub, deux fois. La deuxième coûte beaucoup moins cher.", h: "Curiosité · modèle « C'est exactement la même vidéo, mais la deuxième fois… » · 1 M de vues", c: MECA, p: "Entrepreneur", f: "Avant / après, écran commenté",
      m: "Les deux versions côte à côte, avec le coût par demande de chacune.",
      s: `C'est la même pub, deux fois. La deuxième coûte beaucoup moins cher.
Même client, même zone, même budget.
Version 1 : [coût par demande]. Ça ne marchait pas, et c'est moi qui l'avais faite.
J'ai changé une seule chose : [ce que tu as vraiment changé].
Version 2 : [coût par demande].
Je te montre la première parce qu'on ne montre jamais les ratés. Pourtant, c'est là que j'apprends.
Si j'avais tout changé d'un coup, je n'aurais jamais su ce qui a marché.
Une seule chose à la fois. C'est lent, mais tu sais pourquoi tu gagnes.`,
      d: ["Série : « La pub ratée de la semaine »", "« Devine laquelle a gagné » (sondage, puis réponse)", "Carrousel : 5 tests, 5 résultats [tes vrais tests]"] },
    { k: "CONNEXION", t: "J'ai arrêté le foot pour aider ma mère. Longtemps, je m'en suis voulu.", h: "Curiosité · modèle « [Un jour], j'ai [acte fort] » · 5,9 M de vues", c: MOI, p: "Étudiant", f: "Face cam et photo de foot",
      m: "Ta photo sur le terrain, puis toi aujourd'hui.",
      s: `J'ai arrêté le foot pour aider ma mère. Longtemps, je m'en suis voulu.
Je jouais au meilleur niveau. J'avais fait des tests en club.
Et puis ma petite sœur est née. Ma mère avait besoin de moi. J'ai tout arrêté.
Pendant des années, je me suis senti comme un raté. Je me disais : tu as abandonné trop vite.
Alors je me suis fait une promesse. La prochaine chose que je commence, je vais au bout.
Le nom Tenacity, il vient de là aussi. [À confirmer : dis-le seulement si c'est vrai.]
Aujourd'hui, je ne vois plus ça comme un échec. J'étais là quand il fallait.`, end: "Qu'est-ce que tu as laissé de côté pour ta famille ?",
      d: ["« Ce que le foot m'a appris pour le business »", "Un message à ta sœur ou à ta mère [avec leur accord]", "Texte sur photo : la promesse que tu t'es faite"] },
    { k: "CONVERSION", t: "Je ne fais pas de Lamborghini. Je ne fais pas de « devenir riche en 7 jours ».", h: "Curiosité · modèle « Moi, je ne fais pas [mode A]. Je ne fais pas [mode B] » · 2,1 M de vues", c: MOI, p: "Salarié", f: "Face cam, puis écran du Discord",
      m: "Toi, puis l'intérieur de Tenacity Circle : la méthode, les appels, les retours.",
      s: `Je ne fais pas de Lamborghini. Je ne fais pas de « devenir riche en 7 jours ».
Tenacity Circle, c'est pour les salariés et les étudiants qui veulent lancer leur agence d'acquisition, sérieusement.
Tu as la méthode en cinq étapes. Tu as des coachings. Tu as mes retours sur tes pubs.
Ce n'est pas pour toi si tu cherches un truc automatique. Ce n'est pas pour toi si tu ne peux pas y consacrer du temps chaque semaine.
C'est ce que j'aurais voulu quand j'étais seul et mal encadré.
On parle d'abord de ta situation, et je te dis si ce n'est pas le moment.
Si tu es déterminé, écris-moi GO en message.`,
      d: ["Visite complète du Discord en 60 secondes", "« Pour qui ce n'est pas fait » (carrousel)", "Un élève présente le programme à ta place [avec son accord]"] },
  ] },
];
