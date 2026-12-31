import type { CycleItem } from "./content-cycle";
/**
 * Cycles 3 et 4 (contenus 43 à 84) : 35 sujets de marque personnelle, adaptés à Teddy, plus 7 contenus d'attention.
 * Les 14 contenus d'attention utilisent quatre formats : réaction, tier list, ça ou ça, laisse-moi deviner.
 * i : le sujet de départ. Mêmes règles que content-cycle.ts : les crochets [..] sont des faits que seul Teddy peut donner.
 */
const MECA = "Le mécanisme", MOI = "Teddy", LUI = "Lui-même";

export const CYCLE_2: { theme: string; items: CycleItem[] }[] = [
  { theme: "Les premiers pas", items: [
    { k: "ATTENTION", i: "Format tier list", t: "Je classe 6 business du pire au meilleur, pour quelqu'un qui a un travail.", h: "Curiosité · modèle « Je note [catégorie], de [niveau] à [niveau] » · 1,7 M de vues", c: MECA, p: "Salarié", f: "Tier list",
      m: "Un tableau S, A, B, C, D. Tu places chaque carte en parlant.",
      s: `Je classe 6 business du pire au meilleur, pour quelqu'un qui a un travail.
Je note trois choses : l'argent à avancer, le temps, et le risque.
Le trading : D. Tu peux tout perdre, et tu apprends avec ton salaire.
Le dropshipping : C. J'ai fait de l'e-commerce. Tu avances la pub, et tu ne revois pas toujours l'argent.
La revente de sneakers : B. J'en ai vendu. Ça marche, mais tu portes du stock.
Le freelance : B. Tu vends ton temps, comme au travail.
La création de contenu : A, mais c'est long.
L'agence d'acquisition : A aussi. Le client paie d'avance, mais tu dois apprendre à vendre.
Il n'y a pas de S. Rien n'est facile. Tu mets quoi, toi, en premier ?`,
      d: ["Le même classement pour un étudiant", "Un business par vidéo, avec tes vrais chiffres", "« Vous m'avez dit que j'avais tort sur le dropshipping » : réponse aux commentaires"] },
    { k: "ATTENTION", i: "10. Tes désaccords · format réaction", t: "« Quitte ton travail demain. » Non. Surtout pas.", h: "Erreur fréquente · modèle « [Mauvais conseil]. Tu vas passer ta vie à le réparer » · 2,7 M de vues", c: MOI, p: "Salarié", f: "Réaction à une vidéo",
      m: "Une vidéo qui pousse à démissionner (visage et nom cachés). Tu mets pause et tu réponds.",
      s: `« Quitte ton travail demain. » Non. Surtout pas.
J'entends ce conseil partout. Et il fait des dégâts.
Tu démissionnes un lundi. Le mois d'après, le loyer tombe, et tu n'as pas un client.
Là, tu ne construis plus. Tu paniques. Tu baisses tes prix, et tu acceptes n'importe qui.
Moi, je te dis l'inverse : garde ton salaire. C'est lui qui te laisse apprendre sans peur.
Tu travailles ton agence le soir. Tu signes un client. Puis un deuxième.
Et le jour où tu pars, tu pars avec des chiffres, pas avec un discours.
Celui qui te dit de sauter ne paiera pas ton loyer.`,
      d: ["Réagir à une vidéo « L'école ne sert à rien »", "« Le bon moment pour démissionner » : tes 3 signes", "Version carrousel : le plan du salarié prudent"] },
    { k: "EXPERTISE", i: "27. Besoin réel", t: "Un artisan ne veut pas de publicité. Voilà ce qu'il veut vraiment.", h: "Erreur fréquente · modèle « [Tactique connue] ne suffit pas. Ce qu'il te faut vraiment, c'est… » · 0,8 M de vues", c: MECA, p: "Étudiant", f: "Tableau blanc",
      m: "Trois cercles, du plus visible au plus profond : la pub, les devis, le planning rempli.",
      s: `Un artisan ne veut pas de publicité. Voilà ce qu'il veut vraiment.
Si tu lui dis « je gère tes pubs », il pense à une facture.
Si tu lui dis « je t'apporte des demandes de devis », il pense à des chantiers.
Mais creuse encore. Pourquoi il veut des chantiers ?
Pour savoir ce qu'il fait le mois prochain. Pour payer son équipe. Pour arrêter de regarder son téléphone.
Il n'achète pas une pub. Il achète un planning rempli.
Alors en appel, ne présente pas ton outil. Demande-lui : « Ton planning, il est plein jusqu'à quand ? »
Sa réponse, c'est ton argument de vente.`,
      d: ["Jeu de rôle : la mauvaise phrase, puis la bonne", "Le même exercice avec un cuisiniste", "Carrousel : « Ce qu'il dit, ce qu'il veut dire »"] },
    { k: "EXPERTISE", i: "33. L'erreur courante", t: "Tu acceptes le premier client qui dit oui. C'est souvent là que tout casse.", h: "Erreur fréquente · modèle « Le problème que je vois le plus, c'est… » · 2,2 M de vues", c: MECA, p: "Entrepreneur", f: "Face cam et liste à l'écran",
      m: "Quatre cases à cocher qui s'affichent une par une.",
      s: `Tu acceptes le premier client qui dit oui. C'est souvent là que tout casse.
Il a dit oui, tu es content, tu lances. Trois semaines après, il est furieux.
Pas parce que ta pub est mauvaise. Parce qu'il n'était pas prêt.
Avant de signer, vérifie quatre choses.
Un : il a de la place dans son planning.
Deux : quelqu'un répond au téléphone.
Trois : un chantier lui rapporte bien plus que le prix de la demande.
Quatre : il accepte de payer avant.
S'il manque une case, règle-la. S'il en manque deux, refuse.
Un mauvais client te coûte plus cher que pas de client.`,
      d: ["Une vidéo par case à cocher", "« Le client que j'aurais dû refuser » [ton vrai cas]", "La liste à offrir en message"] },
    { k: "PREUVE", i: "17. L'histoire d'un client", t: "Morgan n'avait jamais lancé une pub. Sept semaines après, plus de 6 000 €.", h: "Curiosité · modèle « [Profil] a construit [business] sans [ce qu'on attend] » · 0,8 M de vues", c: LUI, p: "Étudiant", f: "Split screen : toi et ses captures",
      m: "Son message ou son tableau de bord, avec son accord.",
      s: `Morgan n'avait jamais lancé une pub. Sept semaines après, plus de 6 000 €.
[À préciser : chiffre d'affaires encaissé ou devis signés.]
Au départ : [sa situation avant].
Sa plus grosse peur : [ce qui faisait hésiter].
La première semaine, on n'a pas touché à la pub. On a [la vraie première étape].
Le moment où ça bloque : [le vrai blocage]. On a changé [l'action précise].
C'est son résultat, pas une promesse pour toi.
Ce que je retiens : ne jamais avoir fait de pub n'était pas un défaut. Il n'y avait aucune mauvaise habitude à corriger.`,
      d: ["Son interview en 5 questions", "« La première pub de Morgan » : on la regarde ensemble", "Carrousel : 7 semaines, 7 étapes [les vraies]"] },
    { k: "CONNEXION", i: "1. Pourquoi tu t'es lancé", t: "Tout le monde regardait Iman Gadzhi. Moi, j'ai lancé mon agence.", h: "Curiosité · modèle « Pendant que tout le monde [suit la mode]… » · 2,3 M de vues", c: MOI, p: "Salarié", f: "Face cam",
      m: "Toi, assis, sans décor. Une vieille capture de tes débuts si tu en as une.",
      s: `Tout le monde regardait Iman Gadzhi. Moi, j'ai lancé mon agence.
À l'époque, on était des milliers devant les mêmes vidéos.
Moi, je sortais de l'e-commerce. J'avais appris la pub avec mon propre argent.
Et j'ai vu une chose simple : des petites entreprises savent travailler, mais ne savent pas se faire trouver.
[Le moment précis où tu t'es dit : je le fais.]
Je n'avais pas [ce qui te manquait]. J'avais une compétence.
Depuis, avec Meta Elite, j'ai accompagné plus de 200 entreprises.
La différence, ce n'était pas la vidéo. C'était d'envoyer le premier message.`, end: "Toi, c'est quelle vidéo qui t'a donné envie de te lancer ?",
      d: ["« Ce que ces vidéos ne disaient pas »", "Story : ta première capture d'agence", "Texte sur photo : la phrase que tu t'es dite ce jour-là"] },
    { k: "CONVERSION", i: "20. Objections surmontées", t: "Tu te méfies des formations ? Tant mieux. Pose-moi ces quatre questions.", h: "Bénéfice concret · modèle « Si tu n'es pas sûr de [X], demande… » · 1,4 M de vues", c: MOI, p: "Salarié", f: "Face cam, questions à l'écran",
      m: "Les quatre questions s'affichent, tu réponds à chacune.",
      s: `Tu te méfies des formations ? Tant mieux. Pose-moi ces quatre questions.
« Est-ce que tu le fais encore ? » Oui. Mon agence tourne, et je te montre mon écran.
« Tu me garantis un revenu ? » Non. Et fuis celui qui te dit oui.
« Combien de temps ça prend ? » Ça dépend de toi. Certains élèves avancent en quelques semaines, d'autres plus lentement.
« Et si ce n'est pas pour moi ? » Je te le dis pendant l'appel, avant que tu paies.
Pose ces quatre questions à tout le monde, pas seulement à moi.
Celui qui s'énerve quand tu demandes, tu as ta réponse.
Tu veux me les poser en direct ? Écris-moi GO en message.`,
      d: ["Une vidéo par question", "« 5 signes qu'une formation est mauvaise »", "Questions-réponses en story, sans filtre"] },
  ] },
  { theme: "Regarde de l'autre côté", items: [
    { k: "ATTENTION", i: "Format ça ou ça", t: "Lui a un client à 4 000 €. Lui a dix clients à 400 €. Lequel dort la nuit ?", h: "Curiosité · modèle « Lui fait [A], lui fait [B]. Qui progresse le plus ? » · 33,9 M de vues", c: MECA, p: "Entrepreneur", f: "Ça ou ça",
      m: "Écran coupé en deux. D'un côté un téléphone calme, de l'autre un téléphone qui vibre sans arrêt.",
      s: `Lui a un client à 4 000 €. Lui a dix clients à 400 €. Lequel dort la nuit ?
Le total est le même : 4 000 €.
Le deuxième a dix appels, dix factures, dix personnes à rassurer.
Le premier a un seul client. Il le connaît, il le soigne.
Alors le premier gagne ? Pas si vite.
Si son client part, il perd tout d'un coup. L'autre n'en perd qu'un dixième.
Ma réponse : commence avec un vrai client bien payé. Puis ajoute-en un deuxième, et un troisième.
Peu de clients, bien choisis. Pas un seul, et pas trente.
Toi, tu prends lequel ?`,
      d: ["« Un gros client ou trois moyens ? »", "« Être bien payé une fois, ou peu tous les mois ? »", "Sondage en story, puis ta réponse"] },
    { k: "ATTENTION", i: "Format laisse-moi deviner", t: "Laisse-moi deviner : 40 vidéos business enregistrées, et toujours zéro client.", h: "Erreur fréquente · modèle « Tu regardes [ça] et tu remarques [ça]. Voilà quoi faire » · 6,6 M de vues", c: LUI, p: "Étudiant", f: "Laisse-moi deviner",
      m: "Tu pointes la caméra du doigt, puis on voit un dossier « Enregistrés » plein.",
      s: `Laisse-moi deviner : 40 vidéos business enregistrées, et toujours zéro client.
Laisse-moi deviner encore. Tu regardes ça le soir, dans ton lit.
Sur le moment, tu es motivé. Le lendemain, tu ne sais pas par où commencer. Alors tu en regardes une autre.
Ce n'est pas de la paresse. Tu as trop d'informations, et aucun ordre.
Fais un test, ce soir. Choisis une seule vidéo. Écris la seule action qu'elle te demande. Fais-la avant demain midi.
Après, tu as le droit d'en regarder une deuxième.
Une vidéo appliquée vaut mieux que quarante vidéos enregistrées.
Oui, même celle-là.`,
      d: ["« Laisse-moi deviner : tu as changé d'idée 3 fois cette année »", "« Laisse-moi deviner : tu attends le bon moment »", "Défi : 7 jours, une action par jour"] },
    { k: "EXPERTISE", i: "31. Mythes du secteur", t: "On t'a menti trois fois sur les agences. Je te montre où.", h: "Curiosité · modèle « On t'a plus menti sur [X] que sur [Y] » · 2,6 M de vues", c: MECA, p: "Salarié", f: "Vrai ou faux",
      m: "Un tampon VRAI ou FAUX tombe sur chaque phrase.",
      s: `On t'a menti trois fois sur les agences. Je te montre où.
Un : « Il faut une équipe. » Faux au départ. Une personne et des outils suffisent pour un premier client.
Deux : « C'est de l'argent passif. » Faux. Un client t'écrit, une campagne se surveille. C'est un vrai travail.
Trois : « Il faut savoir tout faire. » Faux aussi. Site, logo, vidéos, réseaux : tu n'en as pas besoin.
Tu fais une seule chose : amener des demandes à une entreprise.
Et il y a une chose vraie, que peu de gens disent : le plus dur, ce n'est pas la pub. C'est de parler au premier client.
Une fois que c'est fait, le reste s'apprend.`,
      d: ["Un mythe par vidéo", "Quiz en story : vrai ou faux", "« Le mythe que je croyais aussi » [le tien]"] },
    { k: "EXPERTISE", i: "34. Ce qu'ils attendent", t: "J'ai mis six ans à comprendre ça : un artisan attend trois choses de toi.", h: "Bénéfice concret · modèle « Il m'a fallu [durée] pour apprendre ce que je vais te dire » · 2,6 M de vues", c: MECA, p: "Entrepreneur", f: "Vue du dessus : feuille et stylo",
      m: "Trois mots écrits en grand : clair, présent, honnête.",
      s: `J'ai mis six ans à comprendre ça : un artisan attend trois choses de toi.
Un : que tu sois clair. Il veut savoir combien de demandes il reçoit, et combien ça coûte. Pas un rapport de douze pages.
Deux : que tu sois présent. Un message court chaque semaine vaut mieux qu'un long silence.
Trois : que tu sois honnête. Quand une semaine est mauvaise, dis-le avant lui.
[Un vrai exemple où tu as annoncé une mauvaise nouvelle à un client.]
On croit qu'un client part à cause des résultats. Souvent, il part parce qu'il ne sait pas ce qui se passe.
Tu veux le garder ? Envoie-lui trois lignes chaque vendredi.`,
      d: ["Le message du vendredi, prêt à copier", "« Comment annoncer une mauvaise semaine »", "Un client répond à la question « Tu attends quoi de moi ? »"] },
    { k: "PREUVE", i: "19. Conversation avec un client", t: "Regarde cette conversation. C'est le message le plus important de mon mois.", h: "Curiosité · modèle « Regarde [ça]. C'est le plus [superlatif] que j'ai vu [cette année] » · 6,5 M de vues", c: MOI, p: "Entrepreneur", f: "Capture commentée",
      m: "Une vraie conversation, nom et numéro cachés, qui défile message par message.",
      s: `Regarde cette conversation. C'est le message le plus important de mon mois.
[Le message du client, mot pour mot, avec son accord.]
On lit vite, et on passe. Mais regarde bien ce qu'il ne dit pas.
Il ne parle pas de clics. Il ne parle pas de design.
Il parle de [ce qui compte pour lui : un chantier, son planning, son équipe].
C'est pour ça que je garde ces captures.
Quand je règle une campagne, je pense à cette phrase, pas à un tableau.
Tes clients te disent ce qu'ils achètent. Il faut juste relire leurs messages.`,
      d: ["Une conversation difficile, et comment elle finit", "« 3 messages de clients qui m'ont appris mon métier »", "Story chaque semaine : le message du vendredi"] },
    { k: "CONNEXION", i: "2. Ton premier client", t: "Il y a six ans, quelqu'un m'a fait confiance alors que je n'avais rien à montrer.", h: "Curiosité · modèle « Il y a [durée], j'ai [action] » · 5,9 M de vues", c: MOI, p: "Étudiant", f: "Face cam, un seul plan",
      m: "Toi, calme. Un ancien message ou une première facture, si tu l'as gardée.",
      s: `Il y a six ans, quelqu'un m'a fait confiance alors que je n'avais rien à montrer.
[À confirmer : la date, et le métier de ce premier client.]
Je l'ai trouvé comme ça : [comment tu l'as rencontré].
Je lui ai demandé [ton premier prix]. J'avais [ce que tu ressentais avant de dire le prix].
Il a dit oui.
Ce que j'ai fait pour lui n'était pas parfait. [Ce que tu ferais autrement aujourd'hui.]
Mais j'ai tenu parole, et [ce qui s'est passé ensuite].
Le premier client ne te paie pas pour ton passé. Il te paie parce que tu as l'air de quelqu'un qui ira au bout.`, end: "Ton premier client, ou ton premier patron : tu te souviens de ce qu'il t'a dit ?",
      d: ["« Mon premier prix, et pourquoi il était trop bas »", "Message à ce premier client [avec son accord]", "Un élève raconte son premier client"] },
    { k: "CONVERSION", i: "25. Appels clients", t: "Je mets le haut-parleur. Écoute ce que je réponds à « c'est trop cher ».", h: "Curiosité · modèle « Regarde, je [action normale]. Mais écoute ce qui se passe quand… » · 5,4 M de vues", c: MECA, p: "Entrepreneur", f: "Jeu de rôle au téléphone",
      m: "Un appel rejoué avec un ami, ou un vrai appel si la personne est d'accord.",
      s: `Je mets le haut-parleur. Écoute ce que je réponds à « c'est trop cher ».
Lui : « 4 000 €, c'est trop cher. »
Moi : « Je comprends. Un chantier te rapporte combien, en moyenne ? »
Lui : « Autour de 5 000 €. »
Moi : « Sur 200 demandes, il t'en faut combien pour rentrer dans tes frais ? »
Silence. Il fait le calcul tout seul.
Je n'ai pas baissé mon prix, et je ne l'ai pas forcé. J'ai posé deux questions.
« Trop cher » veut souvent dire « je ne vois pas encore ce que j'y gagne ».
C'est ce genre d'appel qu'on travaille avec mes élèves.
Tu veux essayer ? Écris-moi GO en message.`,
      d: ["Même scène : « Je dois réfléchir »", "Même scène : « J'ai déjà essayé la pub, ça ne marche pas »", "Un élève joue l'appel, tu le corriges [avec son accord]"] },
  ] },
  { theme: "Ce que j'ai payé cher", items: [
    { k: "ATTENTION", i: "Format tier list", t: "Il y a un métier qui a un avantage sur tous les autres. Je les classe.", h: "Curiosité · modèle « [X] a un avantage sur tous les autres [Y] » · 2,3 M de vues", c: MECA, p: "Entrepreneur", f: "Tier list",
      m: "Des cartes métiers que tu places de D à S : paysagiste, couvreur, serrurier, cuisiniste, nettoyage.",
      s: `Il y a un métier qui a un avantage sur tous les autres. Je les classe.
Je regarde une chose : ce que vaut un seul client, et combien de personnes cherchent ce service.
Nettoyage de canapés : [ta note]. Petit panier, mais des demandes toutes les semaines.
Serrurier : [ta note]. Très urgent, et beaucoup de concurrence.
Couvreur : [ta note]. Gros chantiers, et des clients qui comparent.
Cuisiniste : [ta note]. Panier élevé, décision lente.
Paysagiste : [ta note]. Chez mes clients, un chantier commence à 5 000 €.
Mon numéro un : [ton choix], parce que [ta vraie raison, vue dans tes comptes].
Ton métier n'est pas dans la liste ? Écris-le, je le classe.`,
      d: ["Partie 2 avec les métiers des commentaires", "« Le métier que je n'accepte plus » [le vrai]", "Un artisan réagit à ton classement"] },
    { k: "ATTENTION", i: "16. Tes convictions · format ça ou ça", t: "Tu veux gagner vite, ou tu veux gagner proprement ?", h: "Curiosité · modèle « Tu achètes [A], ou tu achètes [B] ? » · 3,8 M de vues", c: MOI, p: "Salarié", f: "Ça ou ça",
      m: "Deux portes dessinées, ou deux côtés de la rue. Tu marches vers l'une des deux.",
      s: `Tu veux gagner vite, ou tu veux gagner proprement ?
Vite, ça existe. Tu promets un résultat que tu ne tiens pas. Tu encaisses, et tu disparais.
Ça marche une fois. Après, tu recommences à zéro, avec un nom abîmé.
Proprement, c'est plus long. Tu dis le vrai prix. Tu livres ce que tu as vendu. Tu appelles quand ça va mal.
Je suis musulman, et pour moi ce n'est pas un détail : je veux savoir d'où vient mon argent.
Mais tu n'as pas besoin d'être musulman pour comprendre ça.
Un client content revient. Un client trompé parle.
Moi, j'ai choisi. Et toi ?`,
      d: ["« Un contrat que j'ai refusé » [le vrai]", "« 3 choses que je ne vendrai jamais »", "Version story : une conviction par jour"] },
    { k: "ATTENTION", i: "9. Ton pire choix · format laisse-moi deviner", t: "Laisse-moi deviner : tu veux tout faire tout seul. C'était mon pire choix.", h: "Erreur fréquente · modèle « L'erreur que j'ai faite avec [sujet], c'est… » · 2,6 M de vues", c: MOI, p: "Entrepreneur", f: "Laisse-moi deviner",
      m: "Toi seul face à un bureau vide, puis un plan avec ton équipe ou un appel de groupe.",
      s: `Laisse-moi deviner : tu veux tout faire tout seul. C'était mon pire choix.
Tu te dis : je vais y arriver, je n'ai besoin de personne.
J'ai dépassé le million de chiffre d'affaires en e-commerce comme ça.
Et comme j'étais seul, personne ne m'a dit : « Arrête. Mets de côté. »
Je n'ai pas manqué de travail. J'ai manqué de quelqu'un qui avait déjà fait le chemin.
Demander de l'aide, ce n'est pas une faiblesse. C'est un raccourci.
Trouve une personne qui est passée par là. Un ami, un ancien patron, un mentor.
Et pose-lui ta question la plus bête.`,
      d: ["« La question bête qui m'aurait sauvé »", "Carrousel : « Seul ou entouré, ce qui change »", "Ta première personne de confiance [qui, et ce qu'elle t'a dit]"] },
    { k: "EXPERTISE", i: "4. Ta leçon la plus chère", t: "Fais ces trois choses le jour où un client te paie. Je les ai apprises trop tard.", h: "Bénéfice concret · modèle « Fais ces [X] choses avec ton argent dès que tu es payé » · 3,1 M de vues", c: MECA, p: "Entrepreneur", f: "Vue du dessus : enveloppes",
      m: "Trois enveloppes : pub, impôts et charges, réserve. Tu répartis des billets factices.",
      s: `Fais ces trois choses le jour où un client te paie. Je les ai apprises trop tard.
Un : sépare l'argent de la pub. Il est au client, pas à toi.
Deux : mets de côté tes impôts et tes charges. Le pourcentage dépend de ton statut : demande à un comptable.
Trois : garde une réserve. Même petite. Même quand tout va bien.
Ce qui reste, c'est à toi.
Moi, j'ai fait l'inverse. J'ai dépassé le million de chiffre d'affaires, j'ai tout remis dans la suite, et il n'est rien resté.
Le chiffre d'affaires, c'est ce qui entre. Ta vie, c'est ce qui reste.
Trois enveloppes. Le jour même. Avant de fêter ça.`,
      d: ["Le même exercice avec un pack à 4 000 €", "« Ma réserve : combien, et pourquoi » [ta règle]", "Un comptable répond à 3 questions"] },
    { k: "PREUVE", i: "23. Meilleur témoignage", t: "Je te lis le meilleur avis qu'on m'a laissé. Et je te dis ce qu'il ne raconte pas.", h: "Curiosité · modèle « Regarde [ça]. Voilà ce que j'aime, et ce que je n'aime pas » · 1,7 M de vues", c: MOI, p: "Salarié", f: "Capture commentée",
      m: "L'avis en grand (publié, ou avec accord), puis toi face caméra.",
      s: `Je te lis le meilleur avis qu'on m'a laissé. Et je te dis ce qu'il ne raconte pas.
« [L'avis, mot pour mot.] »
C'est [prénom ou métier de la personne]. On a travaillé ensemble [durée].
Voilà ce que l'avis ne raconte pas.
Le début a été compliqué : [ce qui n'a pas marché tout de suite].
On a changé [ce que vous avez corrigé ensemble].
Et c'est seulement après que [le résultat réel].
Un avis montre la fin. Moi, je préfère te montrer le milieu.
Parce que c'est au milieu que la plupart des gens arrêtent.`,
      d: ["Le pire avis, et ta réponse", "La personne raconte sa version en vidéo", "Carrousel : l'avis, le début, le milieu, la fin"] },
    { k: "CONNEXION", i: "7. Presque abandonné", t: "J'ai failli tout arrêter. Attends, laisse-moi t'expliquer.", h: "Curiosité · modèle « [Phrase choc]. Attends, écoute-moi » · 1,1 M de vues", c: MOI, p: "Entrepreneur", f: "Face cam, lumière du soir",
      m: "Toi seul, le soir. Pas de musique triste, pas d'images d'illustration.",
      s: `J'ai failli tout arrêter. Attends, laisse-moi t'expliquer.
C'était [la période]. Je venais de [ce qui s'était passé].
Ce soir-là, j'ai [ce que tu as vraiment fait ou pensé].
Il faut savoir une chose : j'avais déjà arrêté le foot, avec le sentiment d'avoir abandonné trop vite.
Et je m'étais fait une promesse : la prochaine fois, je vais au bout.
Alors le lendemain, j'ai fait une seule chose : [ta vraie action].
Ce n'était pas un grand discours. C'était juste un jour de plus.
On croit que ceux qui réussissent ne doutent pas. Moi, je doute. Et je continue quand même.`, end: "C'est quoi, le jour où tu as failli arrêter ?",
      d: ["« Ce que je fais les jours où je doute »", "Story : une phrase à te relire quand c'est dur", "Un élève raconte son moment de doute"] },
    { k: "CONVERSION", i: "13. Qui tu refuses d'aider", t: "Il y a trois personnes que je refuse. Même si elles veulent payer.", h: "Curiosité · modèle « Il n'y a que [X] personnes dont tu as besoin pour… » · 2,5 M de vues", c: MOI, p: "Salarié", f: "Face cam, trois cartes à l'écran",
      m: "Trois cartes que tu retournes l'une après l'autre.",
      s: `Il y a trois personnes que je refuse. Même si elles veulent payer. [Confirme ces trois refus, ou mets les tiens.]
Un : celle qui veut de l'argent la semaine prochaine. Je n'ai pas ça à vendre.
Deux : celle qui met ses dernières économies. Garde ton argent, et reviens plus tard. Mon contenu gratuit suffit pour commencer.
Trois : celle qui veut que je fasse le travail à sa place. Je t'accompagne, je ne te porte pas.
Pourquoi je te dis ça ? Parce qu'un élève qui n'est pas prêt perd son argent, et moi, je perds mon nom.
Si tu ne t'es reconnu dans aucune des trois, on peut parler.
Écris-moi GO en message, et dis-moi où tu en es.`,
      d: ["« Les 3 personnes que j'accepte tout de suite »", "« J'ai dit non à quelqu'un hier » [le vrai cas]", "Carrousel : es-tu prêt ? 6 cases à cocher"] },
  ] },
  { theme: "Derrière les chiffres", items: [
    { k: "ATTENTION", i: "5. Premier mois à 10 000 € · format réaction", t: "Il annonce 10 000 € par mois. C'est fou que personne ne pose cette question.", h: "Curiosité · modèle « C'est fou que personne ne remette ça en question » · 6,1 M de vues", c: MOI, p: "Salarié", f: "Réaction à une vidéo",
      m: "Une vidéo « 10 000 € par mois » (visage et nom cachés), puis ton calcul au stylo.",
      s: `Il annonce 10 000 € par mois. C'est fou que personne ne pose cette question.
Dix mille de quoi ? De chiffre d'affaires, ou de bénéfice ?
Parce que sur 10 000 €, tu enlèves la pub. Tu enlèves les outils. Tu enlèves les charges et les impôts.
Moi, mon premier mois à 10 000 €, c'était [le mois et l'année].
Il m'est resté [ce qu'il te restait vraiment].
C'était bien. Mais ce n'était pas 10 000 € dans ma poche.
Je ne dis pas que ces gens mentent. Je dis qu'il manque une ligne.
La prochaine fois que tu vois un gros chiffre, demande : « Et à la fin, il reste combien ? »`,
      d: ["« Je te montre un vrai mois, ligne par ligne » [tes chiffres]", "Réagir à une capture de paiement", "Carrousel : du chiffre d'affaires au bénéfice"] },
    { k: "ATTENTION", i: "Format laisse-moi deviner", t: "Laisse-moi deviner ta semaine. Dimanche, 18 h, et tu penses déjà à lundi.", h: "Curiosité · modèle « Si tu [comportement], c'est le signe de… » · 5,4 M de vues", c: LUI, p: "Salarié", f: "Laisse-moi deviner",
      m: "Un canapé, une télé allumée, un réveil réglé pour le lundi.",
      s: `Laisse-moi deviner ta semaine. Dimanche, 18 h, et tu penses déjà à lundi.
Le lundi, tu te dis : cette semaine, je m'y mets.
Le mercredi, tu es fatigué. Le vendredi, tu souffles. Et le dimanche, ça recommence.
J'ai été salarié, puis directeur de magasin. [Ton vrai dimanche soir à cette époque, en une phrase.]
Tu n'es pas obligé de détester ton travail pour vouloir autre chose.
Commence par une heure. Le dimanche, à 18 h, justement.
Pendant cette heure, tu ne regardes rien. Tu choisis un métier, une ville, et tu écris à une personne.
Dans un mois, ça fait quatre dimanches utiles.
Je t'ai bien deviné ?`,
      d: ["« Laisse-moi deviner ton métier en 3 questions »", "« Laisse-moi deviner : on te dit que tu rêves trop »", "Série : quatre dimanches, quatre actions"] },
    { k: "EXPERTISE", i: "15. Ta méthodologie", t: "Un client vient de payer. Voilà ce que je fais avant de lancer la pub.", h: "Bénéfice concret · modèle « Tu as [situation], tu ne veux pas [échec]. Voilà quoi faire » · 8,3 M de vues", c: MECA, p: "Entrepreneur", f: "Écran commenté",
      m: "Ta vraie liste de démarrage, cochée ligne par ligne.",
      s: `Un client vient de payer. Voilà ce que je fais avant de lancer la pub.
Un débutant ouvre le gestionnaire de publicités tout de suite. Moi, je l'ouvre en dernier.
D'abord, je lui pose cinq questions. Quel service, dans quelle zone, à quel prix, avec combien de place, et qui répond au téléphone.
Ensuite, j'écris le formulaire. C'est lui qui trie les curieux.
Après, je prépare le message automatique : la personne reçoit une réponse tout de suite.
Puis je fais un test : je remplis moi-même le formulaire, et je regarde où la fiche arrive.
Et seulement là, je crée la pub.
Une pub qui marche dans un système cassé, ça perd juste de l'argent plus vite.`,
      d: ["Les cinq questions, à copier", "« Mon formulaire, question par question »", "Le test filmé, du clic à la fiche"] },
    { k: "EXPERTISE", i: "24. Coulisses travail", t: "Je te montre la partie de mon travail que personne ne filme.", h: "Curiosité · modèle « Laisse-moi te montrer la partie la plus [superlatif] de [X] » · 4,7 M de vues", c: MOI, p: "Étudiant", f: "Écran filmé, voix off",
      m: "Ton écran en accéléré : campagnes, messages, corrections. Noms cachés.",
      s: `Je te montre la partie de mon travail que personne ne filme.
Pas la plage. Pas le café. Ça.
Je regarde les demandes arrivées cette nuit. Je lis les réponses une par une.
Là, trois personnes ont laissé un faux numéro. Je change une question du formulaire. [Garde cet exemple seulement s'il est vrai ce jour-là.]
Ici, une pub fatigue. Je ne la coupe pas : j'en prépare une nouvelle.
Et là, j'écris à un client pour savoir combien de personnes il a rappelées.
Aujourd'hui, ça m'a pris [durée réelle].
Ce n'est pas spectaculaire. Mais c'est ça qui fait qu'un client reste.
Si tu aimes améliorer les choses petit à petit, tu vas aimer ce métier.`,
      d: ["Série : « 10 minutes dans mon compte »", "« Ce que font mes agents IA pendant ce temps »", "Le même écran, un mauvais jour"] },
    { k: "PREUVE", i: "18. Avant / après client", t: "À gauche, avant. À droite, après. Devine ce qu'on a changé.", h: "Curiosité · modèle « Bon [X] contre mauvais [X] » · 1 M de vues", c: MECA, p: "Entrepreneur", f: "Avant / après",
      m: "Deux tableaux de bord du même client, noms cachés, mêmes dates sur deux périodes comparables.",
      s: `À gauche, avant. À droite, après. Devine ce qu'on a changé.
Même entreprise, même zone.
Avant : [nombre] demandes par mois, à [coût] chacune.
Après : [nombre] demandes par mois, à [coût] chacune.
On n'a pas doublé le budget. Il était à [montant], il est à [montant].
On n'a pas refait le site.
Ce qu'on a changé, c'est [le vrai changement : l'offre, la première phrase, le formulaire ou la zone].
Une seule chose.
Avant de dépenser plus, cherche ce qui bloque. Souvent, c'est plus petit que tu crois.`,
      d: ["La même chose sur le planning du client", "« Tu avais deviné ? » : lecture des commentaires", "Carrousel : 3 clients, 3 changements"] },
    { k: "CONNEXION", i: "30. Fierté client", t: "Ce qui me rend fier dans mon métier, ce n'est pas un chiffre.", h: "Curiosité · modèle « Je ne [action attendue] pas, je [action inattendue] » · 0,8 M de vues", c: MOI, p: "Entrepreneur", f: "Texte sur images de vie, voix off",
      m: "Des images d'un chantier d'un client (avec son accord), ou toi au téléphone.",
      s: `Ce qui me rend fier dans mon métier, ce n'est pas un chiffre.
C'est [prénom ou métier du client].
Quand on a commencé, il [sa situation : seul, sans visibilité, prêt à arrêter].
Un jour, il m'a dit : « [sa vraie phrase]. »
Il avait [ce qu'il a pu faire : embaucher, refuser un chantier, prendre des vacances].
Moi, j'ai fait des pubs. Lui, il a fait tout le reste.
Mais ce jour-là, j'ai compris à quoi je sers.
Derrière une demande de devis, il y a un homme, une équipe, et souvent une famille.`, end: "Dans ton travail, c'est quoi le dernier moment qui t'a rendu fier ?",
      d: ["Le client raconte la même histoire", "« Le client que je n'oublie pas »", "Story : une photo de chantier et une phrase"] },
    { k: "CONVERSION", i: "26. Ton offre", t: "On ouvre Tenacity Circle ensemble. Tu vois tout avant de décider.", h: "Bénéfice concret · modèle « On regarde [produit] de plus près » · 11,8 M de vues", c: MECA, p: "Salarié", f: "Écran filmé",
      m: "Le Discord ouvert, salon par salon. Messages privés et noms cachés.",
      s: `On ouvre Tenacity Circle ensemble. Tu vois tout avant de décider.
Ici, la méthode, en cinq étapes : les bases, la niche et l'offre, la machine à leads, la vente, le développement.
Là, les coachings : [combien par semaine, et avec qui].
Ici, tu envoies ta pub, et tu reçois mon retour.
Et là, les autres élèves. Tu n'avances pas seul.
Ce que tu ne trouveras pas : un bouton magique, et une promesse de revenu.
C'est pour des salariés, des étudiants et des entrepreneurs qui ont du temps chaque semaine et qui veulent bâtir une agence d'acquisition.
Tu as une question avant ? Écris-moi GO en message, et on en parle.`,
      d: ["Une vidéo par salon", "« Ta première semaine dans Tenacity Circle »", "Questions-réponses : « Ce que tu veux savoir avant »"] },
  ] },
  { theme: "Tomber, puis reconstruire", items: [
    { k: "ATTENTION", i: "3. Ton plus gros échec · format tier list", t: "Je classe mes échecs, du moins grave à celui qui m'a coûté le plus cher.", h: "Curiosité · modèle « Je note [catégorie], de [niveau] à [niveau] » · 1,7 M de vues", c: MOI, p: "Entrepreneur", f: "Tier list",
      m: "Un tableau à l'écran. Tu places tes échecs toi-même, sans rire de toi.",
      s: `Je classe mes échecs, du moins grave à celui qui m'a coûté le plus cher.
Tout en bas : les refus. J'avais mes diplômes, et personne ne me prenait. Sur le moment, ça fait mal. Aujourd'hui, je dis merci.
Juste au-dessus : [un petit échec avec les sneakers ou un premier business].
Au milieu : [un client que tu as perdu, et pourquoi].
Et tout en haut : l'e-commerce. Plus d'un million de chiffre d'affaires, tout réinvesti, et rien à la fin.
Celui-là m'a coûté le plus cher. Mais il m'a laissé une chose : je savais faire de la pub.
C'est avec ça que j'ai construit Meta Elite.
Fais ton classement. Tu vas voir : le pire t'a souvent donné le meilleur.`,
      d: ["Une vidéo par échec", "« L'échec que je n'ai jamais raconté » [si tu en as envie]", "Les échecs des abonnés, classés avec leur accord"] },
    { k: "ATTENTION", i: "Format ça ou ça", t: "Un artisan ou une start-up : tu choisis lequel comme premier client ?", h: "Curiosité · modèle « On te propose [A] et [B]. Tu choisis quoi ? » · 18,6 M de vues", c: MECA, p: "Étudiant", f: "Ça ou ça",
      m: "Un casque de chantier d'un côté, un ordinateur couvert d'autocollants de l'autre.",
      s: `Un artisan ou une start-up : tu choisis lequel comme premier client ?
La start-up fait rêver. Des beaux bureaux, un joli nom, une photo pour Instagram.
Mais tu parles à trois personnes, tu attends une réunion, et tu fais un devis de dix pages.
L'artisan, tu parles directement à celui qui décide.
Il ne te demande pas ta stratégie. Il te demande : « Ça m'apporte combien de clients ? »
S'il comprend, il répond vite.
Pour débuter, je prends l'artisan. Sans hésiter.
La start-up, garde-la pour quand tu auras des résultats à montrer.
Et toi, casque ou ordinateur ?`,
      d: ["« Un restaurant ou un couvreur ? »", "« Ta ville ou une autre ? »", "Micro-trottoir : la même question à des étudiants"] },
    { k: "EXPERTISE", i: "21. Erreurs corrigées", t: "Voilà comment transformer une mauvaise pub en bonne pub, en quatre corrections.", h: "Bénéfice concret · modèle « Voilà comment transformer un mauvais [X] en… » · 1,7 M de vues", c: MECA, p: "Étudiant", f: "Écran commenté",
      m: "Une pub que tu as inventée pour l'exercice, corrigée en direct au stylo rouge.",
      s: `Voilà comment transformer une mauvaise pub en bonne pub, en quatre corrections.
Je l'ai écrite exprès pour l'exercice : « Votre expert paysagiste de confiance depuis 15 ans. Contactez-nous ! »
Un : elle parle de lui. On parle du client : « Ton jardin ne ressemble à rien depuis l'hiver ? »
Deux : elle ne dit pas où. On ajoute la ville.
Trois : elle ne dit pas ce qu'on reçoit. On écrit : « Reçois un devis gratuit. »
Quatre : l'image, c'est un logo. On met un vrai jardin, avant et après.
Même entreprise, même budget. Mais maintenant, la bonne personne s'arrête.
Relis ta dernière pub avec ces quatre points.`,
      d: ["Corriger la pub d'un abonné [avec son accord]", "Le même exercice sur un formulaire", "Carrousel : avant, correction, après"] },
    { k: "EXPERTISE", i: "14. Tes méthodes", t: "Trois façons d'avoir un client, sans appeler un seul inconnu.", h: "Bénéfice concret · modèle « [X] choses que tu peux faire dès maintenant pour [but] » · 2,3 M de vues", c: MECA, p: "Salarié", f: "Tableau blanc",
      m: "Trois colonnes : ton entourage, ton contenu, ta pub.",
      s: `Trois façons d'avoir un client, sans appeler un seul inconnu.
Un : ton entourage. Tu connais forcément quelqu'un qui connaît un artisan. Demande une présentation, pas un service.
Deux : ton contenu. Explique ce que tu fais pour un métier, chaque semaine. Un couvreur qui te lit te connaît déjà.
Trois : ta propre pub. Fais pour toi ce que tu vends aux autres.
Moi, aujourd'hui, mes clients viennent surtout de [ta vraie source numéro un].
Pour débuter, commence par la première. Elle est gratuite, et elle va plus vite.
Écris dix noms ce soir. Pas dix artisans : dix personnes qui en connaissent un.`,
      d: ["Le message exact à envoyer à ton entourage", "« Mon système, étape par étape » [ce que tu utilises]", "Défi en story : dix noms en dix minutes"] },
    { k: "PREUVE", i: "22. Transformation d'un client", t: "Un client m'a envoyé ses chiffres hier. Je te montre ce qui a changé.", h: "Curiosité · modèle « [Quelqu'un] a [business], et il vient de m'écrire que… » · 7,6 M de vues", c: MECA, p: "Entrepreneur", f: "Split screen Miro",
      m: "Une frise : le premier jour, le milieu, aujourd'hui. Avec son accord, ou nom caché.",
      s: `Un client m'a envoyé ses chiffres hier. Je te montre ce qui a changé. [Remplace « hier » par le vrai moment.]
Le premier jour : [son métier], [sa zone], [nombre] demandes par mois.
Il trouvait ses clients avec [bouche-à-oreille, annuaire, autre].
Au bout de [durée] : [ce qui commence à bouger].
Aujourd'hui : [son chiffre actuel].
Mais le vrai changement, ce n'est pas le nombre.
Avant, il acceptait tout. Aujourd'hui, il [ce qu'il peut choisir ou refuser].
Voilà ce qu'apporte un téléphone qui sonne régulièrement : le droit de choisir.
C'est ça que tu vends, avec une agence d'acquisition.`,
      d: ["La même frise pour un élève", "Le client montre son planning", "« Ce qui n'a pas changé » : la partie honnête"] },
    { k: "CONNEXION", i: "8. Tout reconstruire", t: "Il ne me restait plus rien. J'ai reconstruit avec une seule compétence.", h: "Curiosité · modèle « À partir d'un [petit montant], j'ai fait [grand résultat] » · 0,8 M de vues", c: MOI, p: "Salarié", f: "Vlog, voix off",
      m: "Jakarta le matin, ton bureau, tes mains sur le clavier.",
      s: `Il ne me restait plus rien. J'ai reconstruit avec une seule compétence.
Plus d'argent de côté. Personne pour me guider.
Mais dans l'e-commerce, j'avais appris une chose à fond : la publicité.
Ça, personne ne pouvait me le reprendre.
Alors je n'ai pas cherché une nouvelle idée. J'ai proposé ce que je savais faire à des petites entreprises.
Le premier mois, [ce qui s'est vraiment passé].
Aujourd'hui, je vis à Jakarta, et j'ai accompagné plus de 200 entreprises.
Quand tout s'écroule, ne regarde pas ce que tu as perdu. Regarde ce que tu sais faire.
Ça, tu l'emportes partout.`, end: "Si tu perdais tout demain, quelle compétence il te resterait ?",
      d: ["« Les 5 compétences que je choisirais aujourd'hui »", "Texte sur image : la phrase de fin", "YouTube : reconstruire, étape par étape"] },
    { k: "CONVERSION", i: "12. Qui tu aides", t: "Tu es salarié ? Étudiant ? Entrepreneur ? Voilà par où tu commences.", h: "Bénéfice concret · modèle « Tu veux [A] ? Tu veux [B] ? Tu veux [C] ? » · 108,1 M de vues", c: LUI, p: "Salarié, étudiant, entrepreneur", f: "Face cam, trois plans",
      m: "Trois lieux ou trois tenues, un par profil.",
      s: `Tu es salarié ? Étudiant ? Entrepreneur ? Voilà par où tu commences.
Salarié : tu as un salaire, mais peu de temps. Bloque trois soirs, et vise un seul client.
Étudiant : tu as du temps, mais peu d'expérience. Commence par une étude de cas sur un métier que tu connais.
Entrepreneur : tu as déjà vendu. Va directement à l'offre et aux appels.
Trois départs différents. La même route derrière : une agence d'acquisition, en cinq étapes.
Ousman livrait des repas. Younes était déjà lancé, et bloqué. Chacun est parti de là où il était.
Écris-moi GO en message, avec ton profil. Je te dis ta première étape.`,
      d: ["Une vidéo par profil", "« Tu es parent ? » : le même exercice", "Trois élèves, trois profils [avec leur accord]"] },
  ] },
  { theme: "Pourquoi je fais ça", items: [
    { k: "ATTENTION", i: "32. Opinions tranchées · format réaction", t: "« Les agences, c'est mort. » Regarde qui dit ça.", h: "Curiosité · modèle « [X]. Est. [Mort] » · 5 M de vues", c: MECA, p: "Entrepreneur", f: "Réaction à une vidéo",
      m: "Une vidéo qui annonce la fin des agences (visage et nom cachés). Pause, puis ta réponse.",
      s: `« Les agences, c'est mort. » Regarde qui dit ça.
Souvent, c'est quelqu'un qui vend le business suivant.
Il y a une part de vrai. L'agence qui facture des posts et des jolis visuels, elle souffre.
L'IA fait ça en quelques minutes.
Mais appelle un couvreur, demain. Demande-lui s'il veut plus de clients.
Tu connais la réponse.
Tant qu'une entreprise a besoin de clients, celui qui les apporte a du travail.
Ce qui est mort, c'est de vendre des tâches. Ce qui reste, c'est de vendre un résultat.
Tu n'es pas d'accord ? Dis-le en commentaire. Je réponds.`,
      d: ["« Le dropshipping, c'est mort ? » : ta vraie réponse", "Réagir à « L'IA remplace tout le monde »", "Débat avec un autre créateur"] },
    { k: "ATTENTION", i: "11. Ta mission · format laisse-moi deviner", t: "Laisse-moi deviner : dans ton entourage, personne n'a de business.", h: "Curiosité · modèle « Tu as du mal à [but], et tu te sens toujours [état] ? » · 1,6 M de vues", c: LUI, p: "Étudiant", f: "Laisse-moi deviner",
      m: "Un quartier filmé simplement, puis toi à Jakarta.",
      s: `Laisse-moi deviner : dans ton entourage, personne n'a de business.
Quand tu en parles, on te dit : « Trouve d'abord un vrai travail. »
Alors tu n'en parles plus.
[Ce que ton entourage disait quand tu parlais de tes projets.]
Moi, j'ai quitté la France, et les quartiers où j'habitais, pour changer d'environnement.
Aujourd'hui, c'est ma mission : être cette personne-là, pour des salariés et des étudiants qui n'en ont pas.
Tu n'as peut-être personne autour de toi. Mais tu as un téléphone.
Choisis bien qui tu écoutes dedans.`,
      d: ["« Comment en parler à tes parents »", "« L'environnement compte plus que la motivation » : ton histoire", "Un élève raconte la réaction de sa famille"] },
    { k: "ATTENTION", i: "Format tier list", t: "Je note les conseils business d'Instagram. Le premier a zéro.", h: "Curiosité · modèle « Je note [catégorie], de [niveau] à [niveau] » · 1,7 M de vues", c: MOI, p: "Étudiant", f: "Tier list",
      m: "Chaque conseil s'affiche. Tu montres une note sur 10 avec une ardoise.",
      s: `Je note les conseils business d'Instagram. Le premier a zéro.
« Quitte ton travail tout de suite. » Zéro sur dix. Le loyer, lui, ne quitte pas.
« Trouve ta passion. » Trois. Ta passion ne paie pas toujours. Trouve d'abord un problème à régler.
« Poste dix fois par jour. » Cinq. Utile si tu sais quoi dire.
« Lis cinquante livres par an. » Quatre. Lis-en un, et applique-le.
« Entoure-toi mieux. » Huit. J'aurais gagné des années.
« Parle à un vrai client cette semaine. » Dix.
C'est le seul conseil qui peut te rapporter quelque chose avant dimanche.
Envoie-moi le pire conseil que tu as entendu. Je le note.`,
      d: ["Partie 2 avec les conseils des abonnés", "Noter les conseils de l'école", "Noter tes propres vieux conseils"] },
    { k: "EXPERTISE", i: "6. Ta plus grande avancée", t: "Tout a changé le jour où j'ai arrêté de vendre mon temps.", h: "Bénéfice concret · modèle « Tout a changé dans ma vie quand j'ai commencé à… » · 2,5 M de vues", c: MECA, p: "Entrepreneur", f: "Tableau blanc",
      m: "Deux lignes : « heures » barré, « demandes livrées » entouré.",
      s: `Tout a changé le jour où j'ai arrêté de vendre mon temps.
Avant, je facturais [ce que tu facturais au début].
Le problème : [ce que ça te coûtait, en temps ou en énergie].
Quand tu vends des heures, le client regarde tes heures. Et il négocie tout.
Puis j'ai changé une phrase. Je ne vends plus « de la gestion de pub ». Je vends des demandes de devis.
Le client ne compte plus mes heures. Il compte ses demandes.
Et si je travaille mieux, je vais plus vite, sans être payé moins.
Essaie avec ton offre. Enlève tout ce que tu fais. Écris seulement ce que le client reçoit.
Si la phrase tient sur une ligne, tu es prêt.`,
      d: ["Réécrire l'offre d'un abonné en direct [avec son accord]", "Carrousel : 5 offres, avant et après", "« L'heure ou le résultat ? » : calcul comparé"] },
    { k: "PREUVE", i: "29. Ton meilleur résultat", t: "Mon meilleur résultat n'est pas celui que tu crois.", h: "Curiosité · modèle « Le plus [trait] du groupe, ce n'est pas [celui qu'on attend] » · 2,4 M de vues", c: MOI, p: "Salarié", f: "Écran commenté",
      m: "Trois captures : la plus grosse, la plus rapide, et celle que tu préfères. Noms cachés.",
      s: `Mon meilleur résultat n'est pas celui que tu crois.
Tu penses au plus gros chiffre. C'est celui-là : [ton plus gros résultat].
Ou au plus rapide : [ton résultat le plus rapide].
Moi, je choisis celui-ci : [le client ou l'élève que tu choisis].
Pourquoi ? Parce qu'au départ, [ce qui rendait ce cas difficile].
On a eu [la vraie difficulté]. Beaucoup auraient arrêté.
Et [durée] plus tard, [où il en est].
Un gros chiffre dépend parfois de la chance ou du budget.
Celui-là, il dépend du travail. C'est pour ça que je le montre.`,
      d: ["Le résultat dont tu es le moins fier", "La personne concernée réagit à la vidéo", "Carrousel : gros, rapide, difficile"] },
    { k: "CONNEXION", i: "35. Ton mode de vie", t: "Ma vie à Jakarta ressemble à des vacances. Ce n'en est pas une.", h: "Curiosité · modèle « Ça ressemble à [X]. Ce n'en est pas. C'est juste [Y] » · 0,6 M de vues", c: MOI, p: "Salarié", f: "Vlog, voix off",
      m: "Une vraie journée : le réveil, le sport, le bureau, la nuit. Rien de mis en scène.",
      s: `Ma vie à Jakarta ressemble à des vacances. Ce n'en est pas une.
Il fait chaud, il y a des palmiers. Et la plupart du temps, je suis devant un écran.
Je me lève à [ton heure]. Je commence par [ta vraie première action].
Mes clients sont en France et outre-mer. Quand ils ouvrent leur journée, la mienne est déjà avancée. Le soir, je réponds encore.
Je n'ai pas de voiture de sport. J'ai [ce que cette vie t'apporte vraiment].
Ce que j'aime, ce n'est pas la chaleur. C'est de choisir à qui je donne mes heures.
La liberté, ce n'est pas ne rien faire. C'est décider.`, end: "Si tu choisissais tes heures, tu commencerais par quoi le matin ?",
      d: ["« Une journée où tout va mal »", "« Ce que je ne montre jamais » [ce que tu veux bien dire]", "Une semaine en 7 stories"] },
    { k: "CONVERSION", i: "28. Ce qui change", t: "Et si je te disais qu'il ne te manque qu'un seul client ?", h: "Bénéfice concret · modèle « Et si je te disais que tu n'es qu'à [distance] de… » · 2,7 M de vues", c: LUI, p: "Salarié", f: "Texte sur image de vie, voix off",
      m: "Un téléphone posé sur une table. Il s'allume à la fin.",
      s: `Et si je te disais qu'il ne te manque qu'un seul client ?
Pas pour devenir riche. Pour changer de question.
Aujourd'hui, tu te demandes : « Est-ce que je peux le faire ? »
Après ton premier client, tu te demandes : « Comment j'en trouve un deuxième ? »
Ce n'est plus la même personne qui parle.
Ousman, Khaled, Morgan : ils sont tous passés par ce premier oui.
Je ne te promets pas une date. Je ne te promets pas un montant.
Je te montre l'ordre des étapes, et je regarde ton travail.
Si tu veux aller chercher ce premier client, écris-moi GO en message.`,
      d: ["Un élève raconte l'heure qui a suivi son premier oui", "« Avant / après le premier client » en texte à l'écran", "Story : « Tu en es à combien de clients ? »"] },
  ] },
];
