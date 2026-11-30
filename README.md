# Pilotage — le système qui centralise ton business

Une seule app pour piloter les **6 pôles** de l'entreprise, avec des agents IA (Claude) qui tournent tout seuls.

| Pôle | Ce que ça fait |
|---|---|
| **1. Marketing** | Stats Instagram / YouTube / TikTok synchronisées (LinkedIn en saisie manuelle), évolution des abonnés, top contenus, idées → publication programmée automatique (LinkedIn, Instagram), **veille concurrentielle IA quotidienne** (Claude + recherche web), formulaires / lead magnets avec stats, liens de tracking, attribution par source jusqu'au cash. |
| **2. Prospection** | Pipeline kanban, **messagerie unifiée LinkedIn + Instagram** (Unipile), aide à la réponse IA, statuts et délais de réponse calculés automatiquement, relances programmées, performance par canal / setter / accroche / relance, End of Day en temps réel. |
| **3. Sales** | RDV remontés de Calendly (avec setter + lien d'origine), tenu / qualifié / signé / perdu + objections, **validation de vente → onboarding automatique** (client créé, contrat e-signature, email de bienvenue, portail client), paiements Stripe en temps réel, **commissions setters/closers calculées automatiquement**, appels Fathom rattachés + **analyse IA de chaque appel**, LTV par source. |
| **4. Delivery** | Kanban projets, **score de santé client** (avancement vs temps, régularité des échanges, heures, demandes), séances, étapes, documents, tâches, renouvellements à ouvrir, **portail client** (avancement, heures restantes, comptes-rendus, documents, demandes). |
| **5. Finance** | Connexion bancaire (GoCardless, gratuit, banques FR dont Qonto/Shine) ou import CSV, **catégorisation automatique** (règles + IA), encaissé vs dépenses, résultat, trésorerie, runway, reste à encaisser. |
| **6. Savoir** | Base de connaissances (scripts, objections, offres, process) utilisée comme contexte par toutes les IA, carte du système, tâches & habitudes, **assistant IA** branché sur toutes les données. |

---

## 1. Mise en ligne (≈ 15 min)

### Option recommandée : Vercel + Neon (Postgres)

1. **Base de données** : crée un projet sur [neon.tech](https://neon.tech) (gratuit) → copie la *connection string* (pooled) dans `DATABASE_URL` et la non-pooled dans `DATABASE_URL_UNPOOLED`.
2. **Code** : pousse ce dossier sur un repo GitHub privé, puis *Import Project* sur [vercel.com](https://vercel.com).
3. **Variables d'environnement** (Vercel → Settings → Environment Variables) :
   ```
   DATABASE_URL=…            # Neon pooled
   DATABASE_URL_UNPOOLED=…    # Neon direct (ajouté auto par l'intégration Neon de Vercel)
   AUTH_SECRET=…             # openssl rand -hex 32
   APP_URL=https://ton-app.vercel.app   (ou ton domaine)
   CRON_SECRET=…             # openssl rand -hex 16
   ```
4. **Créer les tables** (une fois, depuis ton ordinateur) :
   ```bash
   npm install
   DATABASE_URL="…" DATABASE_URL_UNPOOLED="…" npx prisma db push   # (inutile sur Vercel : fait au build)
   ```
5. Ouvre l'URL → page **/setup** → crée ton compte admin. C'est prêt.

> Les crons (`vercel.json`) se déclenchent tout seuls : **toutes les heures** (publications, relances, synchro réseaux) et **chaque matin à 6h UTC** (veille, idées, banque, appels, compta). Le cron horaire nécessite le plan Vercel Pro ; sur le plan gratuit, utilise [cron-job.org](https://cron-job.org) avec les URLs affichées dans *Réglages → Agents*.

### En local
```bash
cp .env.example .env     # remplis DATABASE_URL / DATABASE_URL_UNPOOLED / AUTH_SECRET
npm install
npx prisma db push
npm run dev              # http://localhost:3000
npm run seed:demo        # (optionnel) données de démo — jamais sur ta base de prod
```

---

## 2. Connecter tes outils (Réglages → Intégrations)

Toutes les clés se collent dans l'app (stockées en base) ou en variables d'environnement (prioritaires). Chaque intégration est indépendante.

| Outil | Ce qu'il faut | Où |
|---|---|---|
| **Claude (IA)** | `ANTHROPIC_API_KEY` | console.anthropic.com → API Keys. Active : veille, idées, aide à la réponse, analyse d'appels, compta, assistant. |
| **Stripe** | `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET` | Stripe → Développeurs → Webhooks → ajoute l'URL `…/api/webhooks/stripe` avec les événements `charge.succeeded`, `charge.refunded`, `charge.updated`, `checkout.session.completed`, `invoice.paid`. Puis *Paiements → Importer l'historique*. |
| **Calendly** | `CALENDLY_TOKEN` (Personal Access Token) | Puis bouton **« Créer le webhook Calendly automatiquement »** dans Réglages. Les emails des closers dans l'app doivent être ceux de leur compte Calendly. |
| **Fathom** | `FATHOM_API_KEY` (+ `FATHOM_WEBHOOK_SECRET` si affiché) | Fathom → Settings → API Access → webhook vers l'URL affichée dans Réglages. Chaque appel est rattaché au lead/client et analysé par l'IA. |
| **Resend (emails)** | `RESEND_API_KEY` + `EMAIL_FROM` | resend.com → vérifie ton domaine. Sert aux emails de bienvenue + contrat. |
| **Instagram** | `META_ACCESS_TOKEN` + `INSTAGRAM_BUSINESS_ID` | Compte Instagram **Business/Créateur** relié à une Page Facebook. App Meta avec `instagram_basic`, `instagram_manage_insights`, `instagram_content_publish`, `pages_read_engagement`. Utilise un token **long-lived** (60 j). |
| **YouTube** | `YOUTUBE_API_KEY` + `YOUTUBE_CHANNEL_ID` | Google Cloud → active *YouTube Data API v3* → clé API. |
| **TikTok** | `TIKTOK_ACCESS_TOKEN` | App TikTok for Developers avec `user.info.stats` + `video.list`. |
| **LinkedIn (publication)** | `LINKEDIN_ACCESS_TOKEN` + `LINKEDIN_AUTHOR_URN` | App LinkedIn avec le produit *Share on LinkedIn* (`w_member_social`). |
| **Messagerie LinkedIn + Instagram** | `UNIPILE_DSN` + `UNIPILE_API_KEY` | [unipile.com](https://unipile.com) (payant) : connecte tes comptes, puis webhook « messaging » vers l'URL affichée dans Réglages. |
| **Banque** | `GOCARDLESS_SECRET_ID` + `GOCARDLESS_SECRET_KEY` | bankaccountdata.gocardless.com (gratuit) → *Finance → Banque → Connecter*. |
| **Zapier / Make / site web** | — | `POST …/api/webhooks/lead?token=…` avec `{ name, email, channel, medium, link, setterEmail }`. |

---

## 3. Premiers pas recommandés

1. **Réglages → Offres** : crée tes offres (prix, durée, heures incluses, modèle de contrat).
2. **Réglages → Équipe** : ajoute setters / closers avec leurs **% de commission**.
3. **Marketing → Liens de tracking** : un lien par emplacement (bio Insta, chaque setter, pubs…) pointant vers ton Calendly → tout est attribué automatiquement.
4. **Savoir** : remplis tes offres, ton script de closing, tes objections et ton process de setting → l'IA s'en sert partout.
5. **Marketing → Veille** : ajoute tes concurrents.
6. **Réglages → Général** : décris ta niche (contexte pour l'IA).

---

## 4. Ce qu'il faut savoir (limites des plateformes, pas de l'app)

- **LinkedIn n'ouvre pas les statistiques des profils personnels** via son API : les stats de posts LinkedIn se saisissent dans *Marketing → Ajouter un contenu* (la publication automatique, elle, fonctionne).
- **YouTube et TikTok** : stats synchronisées, mais la publication automatique de vidéos n'est pas proposée (APIs d'upload soumises à audit) → les idées ciblant ces plateformes restent à publier à la main.
- **Publication Instagram** : nécessite une URL publique d'image/vidéo (Drive public, Cloudinary, S3…).
- **Messages LinkedIn / Instagram** : aucune API officielle ne les ouvre aux indépendants → Unipile est le pont. Sans Unipile, tu peux journaliser les échanges manuellement (les stats fonctionnent pareil).
- **Banque** : l'accès DSP2 expire au bout de 90 jours → reconnecte depuis *Finance → Banque*.
- **Tokens Meta** : à renouveler tous les 60 jours (ou utilise un token d'utilisateur système Business Manager, qui n'expire pas).

## Stack
Next.js 16 (App Router, Server Actions) · PostgreSQL + Prisma · Claude (`@anthropic-ai/sdk`) · Stripe · Tailwind · Recharts.
