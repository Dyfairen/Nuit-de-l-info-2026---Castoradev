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
- **Compagnon rétro Henri le protogène** : mascotte d'interface contextuelle réglable sur 5 niveaux d'intrusion (`muet` à `clippy`), persistés dans Firestore (`preferences/{uid}`).

---

## Défis sélectionnés par l'équipe

| Défi | Porteur / Partenaire | Thématique | Statut |
| :--- | :--- | :--- | :--- |
| **All in sur l'expérience utilisateur** | CGI (hub UFR Math-Info Strasbourg) | Ergonomie, UX & Accessibilité | En cours (passe finale a11y) |
| **Conforme by design** | IUT de Bayonne et du Pays Basque | Droit du numérique & RGPD | Réalisé |
| **Faire revenir une mascotte d'antan** | CESI Arras | IHM & Compagnon d'interface | Réalisé |
| **GreenSkill** | IUT de Villetaneuse / USPN | Éco-conception & Skill IA | En cours |
| **Le dRAMe de la pénurie** | DO IT Montpellier | Éco-conception & Sobriété matérielle | En cours |

### Détail de l'implémentation des défis

1. **All in sur l'expérience utilisateur**
   - Salle de casino 3D immersive (Three.js) avec 3 mini-jeux complets, effets sonores WebAudio désactivables (`src/utils/casinoAudio.ts`) et boucle économique unifiée (`coins` ↔ collection ↔ gacha ↔ casino).
   - Navigation clavier (`Escape` pour fermer modales/tables, lien d'évitement `#main`, déplacements `ZQSD`/flèches + `E`), attributs `aria-*` et prise en charge de `prefers-reduced-motion`.
   - *Reste à faire :* passe finale de vérification d'accessibilité clavier/lecteur d'écran sur la scène 3D et les modales.

2. **Conforme by design**
   - Page `/mentions-legales` complète (`src/pages/MentionsLegales.tsx`) fidèle au comportement réel : transparence sur Firebase Auth, Cloud Firestore (`users`, `collections`, `preferences`) et le cache `localStorage`, absence totale de cookies publicitaires ou traceurs tiers, tables de probabilités Gacha & règles du Casino 3D.
   - Exercice direct du droit à l'effacement (`src/components/auth/DeleteAccountPanel.tsx`) depuis `/mentions-legales` et la modale de compte (`src/components/auth/AccountModal.tsx`), consentement explicite à l'inscription (`/inscription`), et en-têtes HTTP de sécurité (`security-headers.conf`).

3. **Faire revenir une mascotte d'antan**
   - Logo vectoriel *Owl Ways Thinking* (`src/components/OwlLogo.tsx`) et compagnon rétro **Henri le protogène** (`src/components/Henri.tsx`, `src/henri/henriBus.ts`, `src/henri/henriFacts.ts`, sprites `public/henri/*.webp`).
   - Henri réagit aux pages visitées, aux tirages, aux défaites au casino et propose 5 niveaux d'intrusion (`muet`, `rare`, `normal`, `bavard`, `clippy`) sauvegardés dans Firestore (`src/store/preferencesRepo.ts`).

4. **GreenSkill**
   - Optimisations appliquées : *lazy loading* des pages (`src/App.tsx`), timer de recharge Gacha actif uniquement si la réserve n'est pas pleine (`src/pages/Gacha.tsx`), icônes SVG inline, catalogue compact `cards.json`, sprites WebP légers, compression gzip et cache immuable Nginx (`nginx.conf`).
   - *Reste à faire :* documenter le *skill* IA d'éco-conception dans le dépôt et découper/charger paresseusement `cards.json`.

5. **Le dRAMe de la pénurie**
   - Pagination de l'album (48 cartes/page), nettoyage systématique des timers et `requestAnimationFrame` au démontage, et libération explicite des ressources WebGL/Three.js (`dispose()` des géométries/matériaux et du `renderer` dans `CasinoScene3D.tsx`).
   - *Reste à faire :* charger paresseusement `cards.json` pour réduire l'empreinte mémoire initiale (chunk principal `index-*.js` ~5,70 Mo).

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
├── firestore.rules             # Règles de sécurité (users, cards, collections, preferences)
├── firestore.indexes.json
├── .env.example                # Modèle des variables d'environnement Firebase
├── TODO.md                     # Feuille de route détaillée
├── scripts/
│   ├── import-wikimaster.mjs   # Import XLSX -> src/data/cards.json (15 000 cartes)
│   └── seed-firebase.mjs       # Peuplement des émulateurs Firebase
├── public/
│   ├── favicon.svg
│   └── henri/                  # Sprites WebP de la mascotte Henri
└── src/
    ├── App.tsx                 # Routage lazy, layout (Header / main / Footer / Henri)
    ├── main.tsx                # Point d'entrée React + HelmetProvider
    ├── index.css               # Styles globaux Tailwind CSS & animations
    ├── assets/fonts/           # Police Montserrat auto-hébergée
    ├── auth/                   # AuthProvider, authService, validation, devAccounts, ProtectedRoute
    ├── components/
    │   ├── Header.tsx          # Barre de navigation, solde de coins, accès compte
    │   ├── Footer.tsx
    │   ├── Henri.tsx           # Compagnon d'interface rétro contextuel
    │   ├── OwlLogo.tsx         # Logo vectoriel inline
    │   ├── MuseumCard.tsx      # Fiche détaillée d'une carte (modale)
    │   ├── CardPreview.tsx
    │   ├── CardVisual.tsx
    │   ├── auth/               # AccountModal, DeleteAccountPanel, GoogleButton, FormAlert…
    │   └── casino/             # CasinoScene3D, SlotMachineGame, BlackjackGame, AmericanRouletteGame, CoinBetSelector, CardBetSelector, DeckHud
    ├── data/
    │   ├── cards.json          # Catalogue compact des 15 000 cartes
    │   ├── cards.ts            # Indexation, cartes exclusives casino et starter deck
    │   ├── rarities.ts         # Raretés, taux gacha et valeurs de défausse en coins
    │   └── types.ts            # Types TypeScript et 13 galeries
    ├── henri/
    │   ├── henriBus.ts         # Bus d'événements et réactions aux cartes
    │   └── henriFacts.ts       # Répliques contextuelles et anecdotes
    ├── lib/
    │   ├── firebase.ts         # Initialisation Firebase Auth / Firestore / App Check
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
    │   ├── Exemple.tsx         # /exemple
    │   └── NotFound.tsx        # 404
    ├── store/
    │   ├── profile.ts          # Modèle Profile, coins, stock gacha, défausse
    │   ├── profileRepo.ts      # Persistance Firestore (users, collections) + cache local
    │   ├── preferencesRepo.ts  # Persistance Firestore (preferences : Henri, cartes masquées)
    │   └── cardsRepo.ts        # Synchronisation référentiel cards/{cardId}
    └── utils/
        ├── casinoAudio.ts      # Synthèse sonore WebAudio
        └── casinoRewards.ts    # Calcul de probabilités et récompenses du casino
```

---

## Équipe

- **Équipe :** Les castordevs
- **Événement :** [Nuit de l'Info 2026](https://www.nuitdelinfo.com/)
