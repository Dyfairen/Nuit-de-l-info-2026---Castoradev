# TODO — Projet Gacha & Casino (Nuit de l'Info 2026)

Feuille de route mise à jour pour le développement de l'application web (**Les castordevs**), orientée **gacha de cartes** (façon Wikimaster), **casino 3D** et **déploiement Docker**, autour du thème du *Musée des réussites de l'Humanité*.

---

## 1. Socle technique & Données

- [x] **Compléter les dépendances du projet** (`package.json`)
  - [x] Installer `react-router-dom`, `react-helmet-async`, `firebase` et `three` (`@types/three`).
  - [x] Choisir et implémenter la solution de persistance :
    - ✅ **Firebase Authentication** + **Cloud Firestore** (`users/{uid}`, `collections/{uid}` via `src/store/profileRepo.ts`, `preferences/{uid}` via `src/store/preferencesRepo.ts`, et référentiel `cards/{cardId}` encodé en Base64 via `src/store/cardsRepo.ts` & `src/lib/cardCodec.ts`), avec synchronisation temps réel (`onSnapshot`), repli/cache `localStorage` et comptes de dev (`src/auth/devAccounts.ts`).
    - ✅ Règles et configuration Firebase complètes (`firebase.json`, `firestore.rules` avec validation des profils, collections, préférences et transitions de recharge gacha côté horloge serveur, `firestore.indexes.json`, `scripts/seed-firebase.mjs`).
- [x] **Modéliser et importer le catalogue de cartes**
  - [x] Définir la structure d'une carte (`src/data/types.ts`, `src/data/rarities.ts`) : `id`, `nom`, `description`, `annee`, `categorie` (13 galeries), `rarete` (5 niveaux : Commune, Rare, Épique, Légendaire, Futur), `illustration`, `imageUrl`, `origine`, `statut`, `disponible`, `statistiques`, `valeurCoinsDefausse`, `prospective`, `casinoExclusive`.
  - [x] Importer le catalogue complet depuis `Wikimaster — 10 000 innovations.xlsx` via `scripts/import-wikimaster.mjs` (`npm run import:cards`) : **15 000 cartes** (2006–2046) au format compact dans `src/data/cards.json` et `src/data/cards.ts`, incluant **12 cartes uniques légendaires exclusives Casino** (`CASINO_UNIQUE_TIERS`).
- [x] **Mettre en place l'état utilisateur & la persistance**
  - [x] Profil connecté (`id`, `pseudo`, `role`, `coins`, `gachaPulls`, `gachaRechargeAt`, `collection`, `createdAt`, démarrage avec `STARTING_COINS = 100` coins).
  - [x] Gestion des doublons (compteur d'exemplaires par carte, défausse unitaire ou globale contre des coins avec option « Garder 1 exemplaire ») et possibilité de jeter/masquer une carte (`throwAwayCard`, `hideCard` / `unhideCards`).

---

## 2. Docker & Déploiement

> **État de vérification :** Les fichiers Docker (`.dockerignore`, `Dockerfile`, `nginx.conf`, `security-headers.conf`, `docker-compose.yml`) sont configurés. Une vérification finale dans le conteneur avec l'ensemble des dernières fonctionnalités reste à effectuer en section 5.

- [x] **Conteneuriser l'application**
  - [x] `.dockerignore` configuré (`node_modules`, `dist`, `.git`, etc.).
  - [x] `Dockerfile` multi-stage (`node:24-alpine` → `nginx:alpine` + `HEALTHCHECK`, incluant `security-headers.conf`).
  - [x] `nginx.conf` avec fallback SPA (`try_files $uri $uri/ /index.html;`), compression gzip, cache long sur `/assets/` et en-têtes de sécurité (`security-headers.conf` : CSP adaptée à Firebase/Google/Wikimedia, HSTS, `X-Frame-Options`, `Permissions-Policy`, etc.).
- [x] **Orchestration (`docker-compose.yml`)**
  - [x] Exposer le conteneur frontend sur `8080:80`.
  - [ ] *(Optionnel / non requis avec Firebase)* Ajouter un service backend + volume persistant dans `docker-compose.yml` si une API locale doit remplacer Firebase.

---

## 3. Pages & Fonctionnalités

### Page d'accueil (`/`)
- [x] Landing page présentant le *Musée des réussites de l'Humanité* (2006–2046), vitrine de cartes et frise chronologique (`src/pages/Home.tsx`).
- [x] Mise en avant des 3 fonctionnalités (tirage gratuit, casino 3D à coins, collection sur 15 000 cartes et 13 galeries).
- [x] Appels à l'action contextuels (vers `/login` si déconnecté, ou accès rapide vers `/gacha`, `/casino`, `/collection` si connecté).
- [x] `src/components/Header.tsx` (navigation bureau/mobile, solde de coins, modale de gestion de compte `AccountModal.tsx`, déconnexion), `src/components/Footer.tsx` et routage lazy dans `src/App.tsx`.

### Authentification (`/login` et `/inscription`)
- [x] Page de connexion (`/login` dans `src/pages/Login.tsx`) : e-mail/mot de passe, option « Rester connecté », réinitialisation de mot de passe, connexion Google, comptes dev en mode `DEV`.
- [x] Page d'inscription (`/inscription` dans `src/pages/SignUp.tsx`) : pseudo, e-mail, mot de passe avec règles en direct, confirmation, case de consentement RGPD vers `/mentions-legales`, inscription Google.
- [x] Validation des champs (`src/auth/validation.ts`, `validatePseudo`), messages d'erreur accessibles (`FormAlert`, `authErrorMessage`, `aria-invalid`, `aria-describedby`) et redirection post-connexion (`safeRedirectPath`).
- [x] Protection des routes (`/gacha`, `/casino`, `/collection`) via `src/auth/ProtectedRoute.tsx`.
- [x] Gestion du compte et suppression sécurisée (`src/components/auth/AccountModal.tsx`, `src/components/auth/DeleteAccountPanel.tsx`) + déconnexion dans `src/components/Header.tsx`.

### Page de gacha de cartes à la Wikimaster (`/gacha`) — *Connecté uniquement*
- [x] Tirage par packs de **5 cartes** (`GACHA_CARDS_PER_PULL`) avec réserve maximale de **10 tirages** (`GACHA_MAX_PULLS`) et recharge automatique de **+1 tirage toutes les 10 minutes** (`GACHA_RECHARGE_INTERVAL_MS`), validée côté Firestore (`validGachaTransition`).
- [x] Table de probabilités standard du gacha et animation d'ouverture / révélation (avec prise en charge de `prefers-reduced-motion` et bouton pour passer l'animation).
- [x] Enregistrement transactionnel dans la collection (« Nouvelle carte ! » ou « Doublon »), réaffichage automatique des cartes précédemment masquées (`unhideCards`) et réactions de la mascotte Henri (`henriReactToCards`).

### Page Casino 3D (`/casino`) — *Connecté uniquement*
- [x] Salle de Casino **3D interactive** (Three.js, déplacement ZQSD / flèches + caméra souris + téléportation HUD + touche `E` / détection de proximité dans `src/components/casino/CasinoScene3D.tsx` et `src/pages/Casino.tsx`).
- [x] **3 mini-jeux jouables** avec effets sonores WebAudio (`src/utils/casinoAudio.ts`) :
  - [x] Machine à sous (`SlotMachineGame.tsx` : mise en coins via `CoinBetSelector.tsx`, rouleaux animés, levier cliquable, gains en coins + cartes bonus).
  - [x] Blackjack (`BlackjackGame.tsx` : mise en cartes via `CardBetSelector.tsx`, deck de départ / pack de secours).
  - [x] Roulette Américaine 00 (`AmericanRouletteGame.tsx` : mise en coins via `CoinBetSelector.tsx`, paris pleins/chances simples/douzaines, gains en coins + cartes bonus).
- [x] Économie de **`coins` raccordée** : solde `profile.coins` affiché dans le HUD et les sélecteurs, transactions atomiques (`handleApplyCoinOutcome`), multiplicateurs de rareté selon la mise (jusqu'à ×25) et **12 cartes uniques légendaires exclusives** débloquées par paliers de mise (`CASINO_UNIQUE_TIERS` dans `src/data/cards.ts` et `src/utils/casinoRewards.ts`).
- [x] Table des probabilités spécifique au casino affichée dynamiquement selon la mise (`getCasinoProbabilityTable`).

### Page de collection (`/collection`) — *Connecté uniquement*
- [x] Affichage paginé (48 cartes/page) des 15 000 cartes du catalogue (possédées en clair avec compteur `×N`, manquantes grisées/verrouillées dans `src/pages/Collection.tsx`).
- [x] Statistiques de progression (`X / Y cartes découvertes`, pourcentage, barre de progression, nombre de doublons, solde de coins).
- [x] Filtres et tris (recherche texte, rareté, galerie/catégorie, statut toutes/possédées/manquantes/doublons, tris par catalogue, rareté, exemplaires, année).
- [x] Modale / fiche détaillée au clic sur une carte (`MuseumCard` : illustration, description, rareté, stats, valeur en coins, exclusivité casino).
- [x] Défausse unitaire (avec option « Garder 1 exemplaire »), action « Défausser tous les doublons » contre des coins, et option « Jeter la carte » (`throwAwayCard` + masquage dans l'album jusqu'à ré-obtention via `preferencesRepo.ts`).

---

## 4. Transversal — Défis Nuit de l'Info 2026

- [ ] **All in sur l'expérience utilisateur**
  - [x] Mécaniques casino riches (salle 3D + 3 jeux + audio WebAudio désactivable), boucle unifiée `coins` ↔ collection ↔ gacha ↔ casino, navigation clavier (`Escape`, lien d'évitement `#main`, ZQSD/flèches + `E`), attributs `aria-*` et prise en charge de `prefers-reduced-motion`.
  - [ ] Effectuer une passe finale de vérification d'accessibilité/navigation clavier (ordre de tabulation et lecteur d'écran sur la scène 3D et les modales).
- [x] **Conforme by design**
  - [x] Page `/mentions-legales` complète (`src/pages/MentionsLegales.tsx`) : mentions légales, transparence Firebase Auth / Cloud Firestore (`users`, `collections`, `preferences`) / cache `localStorage`, encart « En bref » harmonisé, outil d'exercice du droit à l'effacement (`DeleteAccountPanel.tsx` sur `/mentions-legales` et `AccountModal.tsx`), absence de traceurs/cookies publicitaires, probabilités Gacha (packs de 5, réserve de 10, +1/10 min) & règles Casino 3D (mises en coins / cartes), en-têtes CSP (`security-headers.conf`) et consentement sur `/inscription`.
- [x] **Faire revenir une mascotte d'antan**
  - [x] Logo vectoriel chouette « Owl Ways Thinking » (`src/components/OwlLogo.tsx`).
  - [x] Compagnon d'interface rétro contextuel **Henri le protogène** (`src/components/Henri.tsx`, `src/henri/henriBus.ts`, `src/henri/henriFacts.ts`, sprites `public/henri/*.webp`) avec 5 niveaux d'intrusion configurables et persistés (`muet`, `rare`, `normal`, `bavard`, `clippy` dans `preferences/{uid}`), commentaires contextuels par page/tirage/casino et mode Clippy interactif.
- [ ] **GreenSkill**
  - [x] Optimisations en place : *lazy loading* des routes (`src/App.tsx`), timer conditionnel uniquement pendant la recharge gacha (`Gacha.tsx`), SVG inline (`OwlLogo.tsx`), encodage compact `cards.json`, sprites WebP légers (`public/henri/*.webp`), compression gzip et cache immuable Nginx.
  - [ ] Concevoir et documenter le *skill* IA d'éco-conception dans le dépôt, puis découper/charger paresseusement `cards.json` pour alléger le chunk principal (`index-*.js` ~5,70 Mo).
- [ ] **Le dRAMe de la pénurie**
  - [x] Pagination de la collection (48 cartes/page), nettoyage des timers et `requestAnimationFrame` au démontage (`Gacha.tsx`, `SlotMachineGame.tsx`, `AmericanRouletteGame.tsx`, `BlackjackGame.tsx`), et libération complète des ressources Three.js (`disposables.forEach(d => d.dispose())` + `renderer.dispose()` dans `CasinoScene3D.tsx`).
  - [ ] Optimiser l'empreinte mémoire du catalogue (chargement dynamique/fragmenté de `cards.json` hors du chunk initial) et ajouter un contenu/encart de sensibilisation explicite à la sobriété mémoire si nécessaire pour le défi.

---

## 5. Vérifications finales

- [x] Exécuter `npm run lint` sans erreur (`oxlint` : 0 erreur, 0 avertissement sur 58 fichiers).
- [x] Exécuter `npm run build` sans erreur TypeScript ni Vite (`tsc -b && vite build` validé).
- [ ] Optimiser la taille des chunks signalée par Vite (`index-*.js` ~5,70 Mo / 859 ko gzip, `Casino-*.js` ~644 ko / 166 ko gzip) pour les défis *GreenSkill* / *Le dRAMe de la pénurie*.
- [x] Compléter `README.md` (structure actuelle du projet, variables `.env` Firebase, scripts `import:cards` / `seed:firebase`, statut final et présentation des 5 défis).
- [ ] Tester tous les parcours dans le conteneur Docker (`docker compose up --build -d` : accueil → inscription/login → gacha + recharge → collection + défausse/masquage → casino 3D + coins → Henri → mentions légales + suppression de compte).
