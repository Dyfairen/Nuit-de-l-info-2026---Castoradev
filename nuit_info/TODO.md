# TODO — Projet Gacha & Casino (Nuit de l'Info 2026)

Feuille de route pour le développement de l'application web (**Les castordevs**), orientée **gacha de cartes** (façon Wikimaster), **casino 3D** et **déploiement Docker**, autour du thème du *Musée des réussites de l'Humanité*.

---

## 1. Socle technique & Données

- [x] **Compléter les dépendances du projet** (`package.json`)
  - [x] Installer `react-router-dom`, `react-helmet-async`, `firebase` et `three` (`@types/three`).
  - [x] Choisir et implémenter la solution de persistance :
    - ✅ **Firebase Authentication** + **Cloud Firestore** (`users/{uid}`, `collections/{uid}` via `src/store/profileRepo.ts`, et référentiel `cards/{cardId}` encodé en Base64 via `src/store/cardsRepo.ts` & `src/lib/cardCodec.ts`), avec repli/cache `localStorage` et comptes de dev (`src/auth/devAccounts.ts`).
    - ✅ Règles et configuration Firebase ajoutées (`firebase.json`, `firestore.rules`, `firestore.indexes.json`, `scripts/seed-firebase.mjs`).
- [x] **Modéliser et importer le catalogue de cartes**
  - [x] Définir la structure d'une carte (`src/data/types.ts`, `src/data/rarities.ts`) : `id`, `nom`, `description`, `annee`, `categorie` (13 galeries), `rarete` (5 niveaux : Commune, Rare, Épique, Légendaire, Futur), `illustration`, `imageUrl`, `origine`, `statut`, `disponible`, `statistiques`, `valeurPointsDefausse`, `prospective`, `casinoExclusive`.
  - [x] Importer le catalogue complet depuis `Wikimaster — 10 000 innovations.xlsx` via `scripts/import-wikimaster.mjs` (`npm run import:cards`) : **15 000 cartes** (2006–2046) dans `src/data/cards.json` et `src/data/cards.ts`.
- [x] **Mettre en place l'état utilisateur & la persistance**
  - [x] Profil connecté (`id`, `pseudo`, `role`, `points`, `lastGachaPullAt`, `collection`, `createdAt`).
  - [x] Gestion des doublons (compteur d'exemplaires par carte et défausse avec option « Garder 1 exemplaire »).

---

## 2. Docker & Déploiement

> **État de vérification :** Les fichiers Docker (`.dockerignore`, `Dockerfile`, `nginx.conf`, `security-headers.conf`, `docker-compose.yml`) sont configurés. Un build Docker initial avait été validé ; une nouvelle vérification avec les dernières fonctionnalités (Firebase, Casino 3D, Collection 15 000 cartes) reste à effectuer en section 5.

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
- [x] Mise en avant des 3 fonctionnalités (tirage gratuit, casino, collection sur 15 000 cartes et 13 galeries).
- [x] Appels à l'action contextuels (vers `/login` si déconnecté, ou accès rapide vers `/gacha`, `/casino`, `/collection` si connecté).
- [x] `src/components/Header.tsx` (navigation bureau/mobile, solde de points, déconnexion), `src/components/Footer.tsx` et routage lazy dans `src/App.tsx`.

### Authentification (`/login` et `/inscription`)
- [x] Page de connexion (`/login` dans `src/pages/Login.tsx`) : e-mail/mot de passe, option « Rester connecté », réinitialisation de mot de passe, connexion Google, comptes dev en mode `DEV`.
- [x] Page d'inscription (`/inscription` dans `src/pages/SignUp.tsx`) : pseudo, e-mail, mot de passe avec règles en direct, confirmation, case de consentement RGPD vers `/mentions-legales`, inscription Google.
- [x] Validation des champs (`src/auth/validation.ts`, `validatePseudo`), messages d'erreur accessibles (`FormAlert`, `authErrorMessage`, `aria-invalid`, `aria-describedby`) et redirection post-connexion (`safeRedirectPath`).
- [x] Protection des routes (`/gacha`, `/casino`, `/collection`) via `src/auth/ProtectedRoute.tsx`.
- [x] Déconnexion dans `src/components/Header.tsx`.

### Page de gacha de cartes à la Wikimaster (`/gacha`) — *Connecté uniquement*
- [x] Tirage principal type *Wikimaster* avec délai de rechargement (`GACHA_COOLDOWN_MS`) et compte à rebours temps réel (`src/pages/Gacha.tsx`, `src/lib/gacha.ts`).
- [x] Table de probabilités standard du gacha et animation d'ouverture / révélation (avec prise en charge de `prefers-reduced-motion` et bouton pour passer l'animation).
- [x] Enregistrement dans la collection du joueur (« Nouvelle carte ! » ou « Doublon ») et blocage tant que le cooldown est actif.

### Page Casino 3D (`/casino`) — *Connecté uniquement*
- [x] Salle de Casino **3D interactive** (Three.js, déplacement ZQSD / flèches + caméra souris + téléportation HUD + détection de proximité dans `src/components/casino/CasinoScene3D.tsx` et `src/pages/Casino.tsx`).
- [x] **3 mini-jeux jouables** avec effets sonores WebAudio (`src/utils/casinoAudio.ts`) :
  - [x] Machine à sous (`SlotMachineGame.tsx` : rouleaux animés, levier cliquable, paires / triple alignement / mega jackpot).
  - [x] Blackjack (`BlackjackGame.tsx`).
  - [x] Roulette Américaine 00 (`AmericanRouletteGame.tsx`).
- [x] Système de mise en cartes (`CardBetSelector.tsx`, `DeckHud.tsx`, pack de départ / pack de secours) et récompenses ajoutées directement à la collection (dont 3 cartes exclusives Casino via `src/utils/casinoRewards.ts`).
- [x] Table des probabilités spécifique au casino affichée pour la transparence utilisateur (`getCasinoProbabilityTable`).
- [ ] **Raccorder l'économie de `points`** dans `/casino` : afficher le solde `profile.points` et permettre de dépenser/miser des points (ou d'échanger des cartes contre des points directement depuis le casino), en cohérence avec ce qui est annoncé sur `/` (`Home.tsx`) et `/collection` (`Collection.tsx`).

### Page de collection (`/collection`) — *Connecté uniquement*
- [x] Affichage paginé (48 cartes/page) des 15 000 cartes du catalogue (possédées en clair avec compteur `×N`, manquantes grisées/verrouillées dans `src/pages/Collection.tsx`).
- [x] Statistiques de progression (`X / Y cartes découvertes`, pourcentage, barre de progression, nombre de doublons, solde de points).
- [x] Filtres et tris (recherche texte, rareté, galerie/catégorie, statut toutes/possédées/manquantes/doublons, tris par catalogue, rareté, exemplaires, année).
- [x] Modale / fiche détaillée au clic sur une carte (`MuseumCard` : illustration, description, rareté, stats, valeur en points, exclusivité casino).
- [x] Défausse unitaire (avec option « Garder 1 exemplaire ») et action « Défausser tous les doublons » convertissant les cartes en points.

---

## 4. Transversal — Défis Nuit de l'Info 2026

- [ ] **All in sur l'expérience utilisateur**
  - [x] Mécaniques casino riches (salle 3D + 3 jeux + audio WebAudio désactivable), navigation clavier (`Escape`, lien d'évitement `#main`), attributs `aria-*` et prise en charge de `prefers-reduced-motion`.
  - [ ] Harmoniser la boucle points ↔ casino et effectuer une passe finale d'accessibilité/navigation clavier sur la scène 3D et les modales.
- [ ] **Conforme by design**
  - [x] Page `/mentions-legales` complète (`src/pages/MentionsLegales.tsx`) : mentions légales, transparence Firebase Auth / Cloud Firestore / cache `localStorage`, outil d'exercice du droit à l'effacement (`deleteProfile`), absence de traceurs/cookies publicitaires, tableau des probabilités Gacha, en-têtes CSP (`security-headers.conf`) et consentement sur `/inscription`.
  - [ ] Mettre à jour l'encart « En bref » de `MentionsLegales.tsx` (qui indique encore « Aucune donnée personnelle envoyée à un serveur tiers » malgré l'usage de Firebase/Google en sections 2–3) et vérifier la cohérence avec les probabilités/règles du Casino.
- [ ] **Faire revenir une mascotte d'antan**
  - [x] Logo vectoriel chouette « Owl Ways Thinking » (`src/components/OwlLogo.tsx`).
  - [ ] Implémenter le compagnon d'interface rétro contextuel (aide non intrusive et désactivable dans le gacha, le casino et le musée).
- [ ] **GreenSkill**
  - [x] Premières optimisations en place : *lazy loading* des routes (`src/App.tsx`), timer conditionnel uniquement pendant le cooldown actif (`Gacha.tsx`), SVG inline (`OwlLogo.tsx`), encodage compact `cards.json`, compression gzip et cache immuable Nginx.
  - [ ] Concevoir et documenter le *skill* IA d'éco-conception dans le dépôt, puis l'appliquer (notamment découper/charger paresseusement `cards.json` pour réduire le bundle principal de ~5,6 Mo signalé au build).
- [ ] **Le dRAMe de la pénurie**
  - [x] Pagination de la collection (48 cartes/page), nettoyage des timers au démontage des composants (`Gacha.tsx`, `SlotMachineGame.tsx`).
  - [ ] Optimiser l'empreinte mémoire du catalogue (évitant de charger les 15 000 cartes d'un bloc dans le chunk initial) et vérifier la libération des ressources Three.js (`dispose()` géométries/matériaux/renderer) dans `CasinoScene3D.tsx`, ainsi que la sensibilisation utilisateur à la sobriété mémoire.

---

## 5. Vérifications finales

- [x] Exécuter `npm run lint` sans erreur (`oxlint` : 0 erreur, 0 avertissement sur 51 fichiers).
- [x] Exécuter `npm run build` sans erreur TypeScript ni Vite (`tsc -b && vite build` validé).
- [ ] Optimiser la taille des chunks signalée par Vite (`index-*.js` ~5,6 Mo, `Casino-*.js` ~632 ko) si visé pour les défis *GreenSkill* / *Le dRAMe de la pénurie*.
- [ ] Compléter `README.md` (structure du projet, variables `.env` Firebase, statut final des 5 défis).
- [ ] Tester tous les parcours dans le conteneur Docker (`docker compose up --build -d` : accueil → inscription/login → gacha + cooldown → collection + défausse → casino 3D → mentions légales + suppression).
