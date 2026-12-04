# Nuit de l'Info 2026 — Les castordevs

Application web développée par l'équipe **Les castordevs** dans le cadre de la **20e édition de la Nuit de l'Info** (3–4 décembre 2026) : [https://www.nuitdelinfo.com/](https://www.nuitdelinfo.com/).

## Contexte & Sujet national

Le projet revisite le thème national **« Musée des réussites de l'Humanité »** (inventions, découvertes, progrès sociétaux et scénarios prospectifs de **2006 à 2046**) sous la forme d'un jeu de collection **gacha à la Wikimaster** couplé à un **casino 3D interactif** :

- **Catalogue de 15 000 cartes** importé depuis `Wikimaster — 10 000 innovations.xlsx`, réparti en **13 galeries** et **5 niveaux de rareté** (*Futuriste*, *Commune*, *Rare*, *Épique*, *Légendaire*).
- **Gacha gratuit du Musée (`/gacha`)** : ouverture de packs de **5 cartes**, réserve maximale de **10 tirages** avec recharge automatique de **+1 tirage toutes les 10 minutes** (vérifiée côté serveur dans les règles Firestore).
- **Casino 3D interactif (`/casino`)** : salle en 3D temps réel (Three.js) avec déplacement à la 1re personne (`ZQSD` / flèches + souris, téléportation HUD, touche `E`) et **3 mini-jeux** :
  - **Machine à sous** et **Roulette Américaine (00)** : mises en **coins** (multiplicateurs de probabilité jusqu'à ×25 selon la mise), gains en coins et cartes bonus ;
  - **Blackjack** : mises en cartes du deck ;
  - **12 cartes uniques légendaires exclusives Casino** débloquées par paliers de mise (`CASINO_UNIQUE_TIERS`).
- **Album & Gestion de collection (`/collection`)** : affichage paginé (48 cartes/page), filtres et tris multi-critères, fiche détaillée, défausse unitaire ou en masse des doublons contre des **coins** (100 coins offerts à l'inscription), et option pour **jeter/masquer** une carte jusqu'à sa prochaine obtention.
- **Compagnon rétro Henri le protogen** : mascotte d'interface contextuelle réglable sur 5 niveaux d'intrusion (`muet` à `survolte`), persistés dans Firestore (`preferences/{uid}`).

---

## Défis sélectionnés par l'équipe

| Défi                                          | Porteur / Partenaire               | Thématique                              | Statut                       |
| :--------------------------------------------- | :--------------------------------- | :--------------------------------------- | :--------------------------- |
| **All in sur l'expérience utilisateur** | CGI (hub UFR Math-Info Strasbourg) | Ergonomie, UX & Accessibilité           | Réalisé                    |
| **Conforme by design**                   | IUT de Bayonne et du Pays Basque   | Droit du numérique & RGPD               | Réalisé                    |
| **Faire revenir une mascotte d'antan**   | CESI Arras                         | IHM & Compagnon d'interface              | Réalisé                    |
| **GreenSkill**                           | IUT de Villetaneuse / USPN         | Éco-conception & Skill IA               | Réalisé                    |
| **Le dRAMe de la pénurie**              | DO IT Montpellier                  | Éco-conception & Sobriété matérielle | Réalisé                    |

### Détail de l'implémentation des défis

1. **All in sur l'expérience utilisateur**

   - Salle de casino 3D immersive (Three.js) avec 3 mini-jeux complets, effets sonores WebAudio désactivables (`src/utils/casinoAudio.ts`) et boucle économique unifiée (`coins` ↔ collection ↔ gacha ↔ casino).
   - Navigation clavier (`Escape` pour fermer modales/tables, piège de focus et restitution du focus via `src/utils/useModalFocus.ts`, lien d'évitement `#main`, déplacements `ZQSD`/flèches + `E`), annonces `aria-live` sur la scène 3D et le booster, étiquettes accessibles sur les cartes de Blackjack et prise en charge de `prefers-reduced-motion`.
   - **Conseiller IA algorithmique de Blackjack** (`src/utils/casinoAdvisorAI.ts`) qui filtre automatiquement les cartes recommandées via un toggle dédié (`src/components/casino/CardBetSelector.tsx`) en protégeant les exemplaires uniques, optimisant les paliers de récompenses avec vos doublons et conservant une réserve pour l'action Doubler, tout en calculant en temps réel la probabilité exacte de dépassement sur le sabot restant (`src/components/casino/BlackjackGame.tsx`).
2. **Conforme by design**

   - Pages `/mentions-legales` (`src/pages/MentionsLegales.tsx`), `/confidentialite` (`src/pages/Confidentialite.tsx`) et `/statistiques` (`src/pages/Statistiques.tsx`) fidèles au comportement réel : transparence sur Firebase Auth, Cloud Firestore (`users`, `collections`, `preferences`, `audience`) et le cache `localStorage`, absence totale de cookies publicitaires ou traceurs tiers, mesure d'audience maison anonyme (`src/lib/audience.ts`, respect de `Global Privacy Control`), boutons de partage sans traceur (`src/components/ShareButtons.tsx`), tables de probabilités Gacha & règles du Casino 3D.
   - Exercice direct du droit à l'effacement (`src/components/auth/DeleteAccountPanel.tsx`) depuis `/confidentialite` et la modale de compte (`src/components/auth/AccountModal.tsx`), consentement explicite à l'inscription (`/inscription`), en-têtes HTTP de sécurité (`security-headers.conf`) et dossier de conformité PDF avec preuves d'audit (`docs/conformite/dossier-conformite.pdf`, `docs/conformite/preuves/`).
3. **Faire revenir une mascotte d'antan**

   - Logo vectoriel *Owl Ways Thinking* (`src/components/OwlLogo.tsx`) et compagnon rétro **Henri le protogen** (`src/components/Henri.tsx`, `src/henri/henriBus.ts`, `src/henri/henriFacts.ts`, `src/henri/henriHelp.ts`, `src/henri/useStuckDetector.ts`, sprites `public/henri/*.webp`).
   - Henri réagit aux pages visitées, aux tirages, aux défaites au casino, détecte les blocages utilisateur (« Montre-moi ») et propose 5 niveaux d'intrusion (`muet`, `rare`, `normal`, `bavard`, `survolte`) sauvegardés dans Firestore (`src/store/preferencesRepo.ts`).
4. **GreenSkill**

   - **Skill IA réutilisable** au format Claude Skills ([`.claude/skills/greenskill-analyser/SKILL.md`](.claude/skills/greenskill-analyser/SKILL.md) et [`.agents/skills/greenskill-analyser/SKILL.md`](.agents/skills/greenskill-analyser/SKILL.md)), activable via `/greenskill-analyser` ou *« réduis la consommation de … »*, complété par la checklist projet [`.agents/skills/greenskill-ecoconception/SKILL.md`](.agents/skills/greenskill-ecoconception/SKILL.md).
   - **Détections et corrections appliquées sur ce dépôt :** fragmentation de `cards.json` en 13 *shards* lazy-loadés (`index-*.js` réduit de ~5,73 Mo à **84,44 ko** / **29,71 ko gzip**), pré-indexation $O(1)$ des tirages Gacha (`src/lib/gacha.ts`, **×712,5** sur 1 000 packs), index de recherche `WeakMap` + *debounce* 150 ms (`src/pages/Collection.tsx`, **×7,9**), déduplication et cache mémoire des lectures Firestore (`Header.tsx`, `profileRepo.ts`), mise en pause/throttling WebGL & raycasting ciblé (`CasinoScene3D.tsx`), transfert zéro-copie `sendfile(2)` dans le micro-serveur C (`docker/server.c`).
   - **Restitution & ROI tokens vs gains :** rapport détaillé dans [`rapport-greenskill.pdf`](rapport-greenskill.pdf) et [`docs/greenskill/rapport-greenskill.md`](docs/greenskill/rapport-greenskill.md) ; benchmark reproductible via `npm run greenskill:bench` (et génération du PDF via `npm run greenskill:pdf`).
5. **Le dRAMe de la pénurie**

   - Pagination de l'album (48 cartes/page), chargement paresseux des 13 fragments du catalogue (`src/data/catalogMeta.ts` + `src/data/cards.ts`, aucune allocation des 15 000 cartes sur l'accueil), nettoyage systématique des timers et `requestAnimationFrame` au démontage, libération explicite des ressources WebGL/Three.js (`dispose()` des géométries/matériaux et du `renderer` dans `CasinoScene3D.tsx`), et section dédiée de sensibilisation à la sobriété mémoire sur la page d'accueil (`src/pages/Home.tsx`).

---

## Stack technique

- **Frontend :** React 19, TypeScript (~7.0), React Router 7, React Helmet Async
- **Bundler & Styles :** Vite 8 (`@vitejs/plugin-react`, `babel-plugin-react-compiler`), Tailwind CSS 4 (`@tailwindcss/vite`), police `Montserrat` auto-hébergée (licence SIL OFL)
- **3D & Audio :** Three.js (`three` / `@types/three`), Web Audio API
- **Authentification & Base de données :** Firebase 13 (Firebase Auth + Cloud Firestore + App Check optionnel), cache `localStorage` et comptes de développement (`src/auth/devAccounts.ts`)
- **Qualité & Déploiement :** Oxlint (`oxlint`), Docker multi-stage (`node:24-alpine` → `nginx:alpine`) avec `security-headers.conf`

---

## Installation et lancement

### Prérequis

- **Node.js** et **npm** (ou **Docker** + **Docker Compose**)

### 1. Installer les dépendances

```bash
npm install
```

### 2. Configurer Firebase (optionnel en dev grâce au mode local)

Copiez `.env.example` vers `.env` puis renseignez vos identifiants Firebase (ou laissez vide pour utiliser le mode local / comptes de développement en mode `DEV`) :

```bash
cp .env.example .env
```

Variables principales dans `.env` :

- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APPCHECK_SITE_KEY` *(optionnel, clé reCAPTCHA v3)*
- `VITE_API_URL` *(optionnel, origine HTTPS d'une API backend)*
- `VITE_FIREBASE_AUTH_EMULATOR_URL` & `VITE_FIREBASE_FIRESTORE_EMULATOR_HOST` *(optionnels, émulateurs locaux)*
- `VITE_SITE_URL` *(optionnel, URL publique de production pour le partage, les mentions légales et le dossier PDF)*

### Comptes de démonstration & Avertissement sécurité

Deux comptes de démonstration sont disponibles sur l'application en ligne (Firebase Authentication) :

| E-mail | Mot de passe | Rôle |
| :--- | :--- | :--- |
| **`test@test.com`** | `TestTest1234!` | `user` |
| **`admin@admin.com`** | `AdminAdmin1234!` | `admin` |

*(En mode développement local sans configuration Firebase, les comptes de repli `src/auth/devAccounts.ts` restent utilisables et synchronisables sur les émulateurs via `npm run seed:firebase`.)*

> **⚠️ Avertissement sécurité (cadre de l'exercice) :**
>
> - Les comptes de démonstration ci-dessus (`test@test.com` et `admin@admin.com`) **ne sont pas sécurisés** : ils sont publiés à des fins exclusives de test et d'évaluation.
> - En conditions réelles de production, aucun identifiant ni secret ne doit être partagé publiquement.

### 3. Commandes disponibles

```bash
# Lancer le serveur de développement Vite
npm run dev

# Vérifier les types TypeScript et générer le build de production
npm run build

# Lancer le linter Oxlint
npm run lint

# Prévisualiser le build de production en local
npm run preview

# Ré-importer les 15 000 cartes depuis "Wikimaster — 10 000 innovations.xlsx"
npm run import:cards

# Peupler les émulateurs Firebase Auth & Firestore (users, collections, 15 000 cards)
npm run seed:firebase

# Tester les règles Firestore d'audience anonyme sur l'émulateur
npm run test:audience-rules

# Lancer l'audit automatisé « zéro traceur » (Playwright)
npm run conformite:audit

# Générer le dossier PDF de conformité (docs/conformite/dossier-conformite.pdf)
npm run conformite:pdf

# Exécuter le benchmark GreenSkill (15 000 cartes & empreinte tokens du skill)
npm run greenskill:bench

# Générer le rapport PDF GreenSkill à la racine (rapport-greenskill.pdf)
npm run greenskill:pdf
```

### 4. Lancement avec Docker

L'image est construite en deux étapes : Node 24 (`npm ci` + `npm run build`) puis Nginx (`nginx:alpine`) qui sert `dist/` avec fallback SPA et en-têtes de sécurité (`security-headers.conf`).

```bash
# Construire et démarrer le conteneur
docker compose up --build -d

# L'application est disponible sur http://localhost:8080

# Arrêter le conteneur
docker compose down
```

---

## Structure du projet

```text
.
├── Dockerfile                  # Build multi-stage Node 24 -> Nginx Alpine + HEALTHCHECK
├── docker-compose.yml          # Orchestration du service frontend (port 8080:80)
├── nginx.conf                  # Configuration SPA, gzip et cache statique
├── security-headers.conf       # En-têtes CSP, HSTS, X-Frame-Options, Permissions-Policy
├── firebase.json               # Configuration Firestore (rules & indexes)
├── firestore.rules             # Règles de sécurité (users, cards, collections, preferences, audience)
├── firestore.indexes.json
├── .env                        # Configuration locale versionnée uniquement pour l'exercice
├── .env.example                # Modèle des variables d'environnement Firebase
├── TODO.md                     # Feuille de route détaillée
├── .agents/
│   └── skills/
│       └── greenskill-ecoconception/SKILL.md # Skill IA d'éco-conception & sobriété matérielle
├── docs/
│   └── conformite/             # Dossier de conformité RGPD (PDF) et preuves d'audit
├── scripts/
│   ├── import-wikimaster.mjs   # Import XLSX -> src/data/cards.json (15 000 cartes)
│   ├── seed-firebase.mjs       # Peuplement des émulateurs Firebase (users, collections, cards)
│   ├── test-audience-rules.mjs # Tests des règles Firestore d'audience anonyme
│   ├── audit-traceurs.py       # Audit Playwright « zéro traceur »
│   └── generate-conformite-pdf.py # Génération du dossier de conformité PDF
├── public/
│   ├── favicon.svg
│   └── henri/                  # Sprites WebP de la mascotte Henri le protogen
└── src/
    ├── App.tsx                 # Routage lazy, layout (Header / main / Footer / Henri)
    ├── main.tsx                # Point d'entrée React + HelmetProvider
    ├── index.css               # Styles globaux Tailwind CSS & animations
    ├── assets/fonts/           # Police Montserrat auto-hébergée
    ├── auth/                   # AuthProvider, authService, validation, devAccounts, ProtectedRoute
    ├── components/
    │   ├── Header.tsx          # Barre de navigation, solde de coins, accès compte
    │   ├── Footer.tsx
    │   ├── BoosterOpening.tsx  # Animation d'ouverture de booster Gacha
    │   ├── Henri.tsx           # Compagnon d'interface rétro contextuel (Henri le protogen)
    │   ├── OwlLogo.tsx         # Logo vectoriel inline
    │   ├── MuseumCard.tsx      # Fiche détaillée d'une carte (modale)
    │   ├── CardPreview.tsx
    │   ├── CardVisual.tsx
    │   ├── ShareButtons.tsx    # Boutons de partage sans traceur
    │   ├── auth/               # AccountModal, DeleteAccountPanel, GoogleButton, FormAlert…
    │   ├── casino/             # CasinoScene3D, SlotMachineGame, BlackjackGame, AmericanRouletteGame, CoinBetSelector, CardBetSelector, DeckHud
    │   └── legal/              # LegalBits (composants des pages légales)
    ├── data/
    │   ├── cards.json          # Catalogue compact des 15 000 cartes (source complète)
    │   ├── featuredCards.json  # 18 cartes mises en avant & totaux (accueil/casino)
    │   ├── shards/             # 13 fragments JSON par galerie chargés paresseusement
    │   ├── catalogMeta.ts      # Métadonnées légères, starter deck et exclusivités casino
    │   ├── cards.ts            # Chargeur paresseux des fragments et indexation
    │   ├── rarities.ts         # Raretés, taux gacha et valeurs de défausse en coins
    │   ├── siteInfo.ts         # Informations légales centralisées (LCEN, RGPD, audience)
    │   └── types.ts            # Types TypeScript et 13 galeries
    ├── henri/
    │   ├── henriBus.ts         # Bus d'événements et réactions aux cartes
    │   ├── henriFacts.ts       # Répliques contextuelles et anecdotes
    │   ├── henriHelp.ts        # Messages d'aide contextuels par route
    │   └── useStuckDetector.ts # Détection de blocage utilisateur
    ├── lib/
    │   ├── firebase.ts         # Initialisation Firebase Auth / Firestore / App Check
    │   ├── audience.ts         # Mesure d'audience maison anonyme sans cookie
    │   ├── cardCodec.ts        # Encodage/décodage Base64 des cartes pour Firestore
    │   └── gacha.ts            # Logique de tirage et suivi par rareté
    ├── pages/
    │   ├── Home.tsx            # /
    │   ├── Login.tsx           # /login
    │   ├── SignUp.tsx          # /inscription
    │   ├── Gacha.tsx           # /gacha (protégée)
    │   ├── Casino.tsx          # /casino (protégée)
    │   ├── Collection.tsx      # /collection (protégée)
    │   ├── MentionsLegales.tsx # /mentions-legales
    │   ├── Confidentialite.tsx # /confidentialite
    │   ├── Statistiques.tsx    # /statistiques
    │   ├── Exemple.tsx         # /exemple
    │   └── NotFound.tsx        # 404
    ├── store/
    │   ├── profile.ts          # Modèle Profile, coins, stock gacha, défausse
    │   ├── profileRepo.ts      # Persistance Firestore (users, collections) + cache local
    │   ├── preferencesRepo.ts  # Persistance Firestore (preferences : Henri, cartes masquées)
    │   └── cardsRepo.ts        # Synchronisation référentiel cards/{cardId}
    └── utils/
        ├── casinoAudio.ts      # Synthèse sonore WebAudio
        ├── casinoRewards.ts    # Calcul de probabilités et récompenses du casino
        └── useModalFocus.ts    # Piège de focus, Échap et restitution de focus des modales
```

---

## Équipe & Liens

- **Équipe :** Les castordevs — Grimaud Charles, Mercat Gautier, Dubois Ryann, Nguyen Anh Quan (**ENSIBS**)
- **Événement :** [Nuit de l'Info 2026](https://www.nuitdelinfo.com/)
- **Dépôt GitHub :** [https://github.com/Dyfairen/Nuit-de-l-info-2026---Castoradev/](https://github.com/Dyfairen/Nuit-de-l-info-2026---Castoradev/)
- **Site déployé (GitHub Pages) :** [https://dyfairen.github.io/Nuit-de-l-info-2026---Castoradev/](https://dyfairen.github.io/Nuit-de-l-info-2026---Castoradev/)
