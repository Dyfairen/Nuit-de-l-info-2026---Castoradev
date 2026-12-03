# TODO — Projet Gacha & Casino (Nuit de l'Info 2026)

Feuille de route pour le développement de l'application web (**Les castordevs**), orientée **gacha de cartes** (façon Wikimaster), **casino « machine à sous »** et **déploiement Docker**, autour du thème du *Musée des réussites de l'Humanité*.

---

## 1. Socle technique & Données

- [x] **Compléter les dépendances du projet** (`package.json`)
  - [x] Installer `react-router-dom` et `react-helmet-async` (déjà importés dans `src/App.tsx` et `src/main.tsx`).
  - [x] Choisir la solution de persistance (backend dédié dans Docker avec SQLite/PostgreSQL + API REST, ou stockage local / API légère selon l'architecture retenue).
    - ✅ Retenu pour l'instant : `localStorage` derrière `src/store/profileRepo.ts` (API asynchrone, remplaçable par une API REST du backend Docker sans toucher aux pages).
- [x] **Modéliser le catalogue de cartes**
  - [x] Définir la structure d'une carte (`id`, `nom`, `description`, `année / période`, `catégorie`, `rareté`, `illustration`, `valeurPointsDefausse`, `statistiques`).
  - [x] Définir les niveaux de rareté (ex. Commune, Rare, Épique, Légendaire, Mythique) et leur valeur en points lors de la défausse.
  - [x] Créer le jeu de cartes initial lié aux réussites de l'Humanité (2006–2046).
- [x] **Mettre en place l'état utilisateur & la persistance**
  - [x] Profil connecté (`id`, `pseudo`, `points`, `lastGachaPullAt`, `collection`).
  - [x] Gestion des doublons (compteur d'exemplaires par carte pour permettre la défausse sans forcément perdre sa carte unique, ou choix libre).

---

## 2. Docker & Déploiement

> **État de vérification (branche `main`) :** Aucun fichier Docker n'est encore présent sur `main`. Une première implémentation existe sur la branche distante `origin/docker` (`43cd250`, non mergée dans `main`) et le build reste bloqué par des erreurs TypeScript dans `Header.tsx` et `Footer.tsx`.

- [ ] **Conteneuriser l'application** *(ébauché sur `origin/docker`, à merger dans `main`)*
  - [ ] Ajouter un fichier `.dockerignore` (`node_modules`, `dist`, `.git`, etc.). *(présent sur `origin/docker`)*
  - [ ] Créer un `Dockerfile` multi-stage : *(présent sur `origin/docker` : `node:24-alpine` → `nginx:alpine` + healthcheck)*
    - Stage 1 (`build`) : image Node pour `npm ci` et `npm run build`.
    - Stage 2 (`serve`) : image légère (ex. `nginx:alpine`) servant le dossier `dist/`.
  - [ ] Configurer Nginx (`nginx.conf`) avec fallback SPA (`try_files $uri $uri/ /index.html;`) pour que les routes React Router (`/login`, `/gacha`, `/casino`, `/collection`) fonctionnent au rechargement. *(présent sur `origin/docker`)*
- [ ] **Orchestration (`docker-compose.yml`)** *(ébauché sur `origin/docker`, à merger dans `main`)*
  - [ ] Exposer le conteneur frontend sur un port dédié (ex. `8080:80`). *(configuré sur `origin/docker`)*
  - [ ] Ajouter le service backend + volume persistant si une API/BDD est ajoutée pour l'auth, les cooldowns et les collections. *(squelette commenté sur `origin/docker` ; persistance actuelle via `localStorage`)*
  - [ ] Vérifier le démarrage complet via `docker compose up --build`. *(non validé : absent de `main` et `npm run build` échoue sur des imports/variables inutilisés dans `src/components/Header.tsx` et `src/components/Footer.tsx`)*

---

## 3. Pages à développer

### Page d'accueil (`/`)
- [ ] Concevoir la landing page présentant le concept (*Musée des réussites de l'Humanité* + collection de cartes Gacha & Casino).
- [ ] Mettre en avant les fonctionnalités principales (tirage gratuit périodique, machine à sous, collection).
- [ ] Ajouter les appels à l'action (bouton vers `/login` si déconnecté, ou accès rapide vers `/gacha`, `/casino`, `/collection` si connecté).
- [ ] Mettre à jour `src/components/Header.tsx`, `src/components/Footer.tsx` et les routes dans `src/App.tsx`.

### Page de login (`/login`)
- [ ] Créer le formulaire de connexion (et éventuellement inscription / création rapide de profil).
- [ ] Gérer la validation des champs, les messages d'erreur accessibles et la redirection post-connexion.
- [ ] Protéger les routes réservées aux utilisateurs connectés (`/gacha`, `/casino`, `/collection`) via un wrapper `ProtectedRoute`.
- [ ] Prévoir la déconnexion dans le `Header`.
- [ ] Intégrer l'information transparente sur les données stockées (*Conforme by design*).

### Page de gacha de cartes à la Wikimaster (`/gacha`) — *Connecté uniquement*
- [ ] Implémenter le tirage principal type *Wikimaster* avec **délais de rechargement (cooldown)**.
- [ ] Afficher un compte à rebours en temps réel lorsque le tirage est en recharge (temps restant avant le prochain pack/tirage gratuit).
- [ ] Définir la table de probabilités standard du gacha Wikimaster (taux de drop par rareté).
- [ ] Ajouter une animation d'ouverture / révélation de la carte tirée.
- [ ] Enregistrer la carte obtenue dans la collection du joueur (indiquer « Nouvelle carte ! » ou « Doublon »).
- [ ] Bloquer/sécuriser le tirage tant que le délai de rechargement n'est pas écoulé.

### Page Casino « Machine à sous » (`/casino`) — *Connecté uniquement*
- [ ] Concevoir l'interface de la machine à sous (rouleaux animés, levier / bouton de *spin*, retour visuel et sonore optionnel).
- [ ] Mettre en place l'économie de **points** :
  - [ ] Afficher le solde de points actuel du joueur.
  - [ ] Définir le coût en points d'un tirage (*pull*) sur la machine à sous (éventuellement plusieurs mises/paliers).
- [ ] Implémenter la mécanique de **défausse de cartes depuis sa collection** :
  - [ ] Permettre de sélectionner une ou plusieurs cartes (ou doublons) de la collection pour les défausser contre des points.
  - [ ] Afficher clairement les points obtenus avant confirmation de la défausse.
- [ ] Configurer des **statistiques / taux de drop différents** du gacha Wikimaster :
  - [ ] Table de probabilités spécifique au casino (ex. probabilités plus avantageuses sur les cartes rares/légendaires, bonus jackpot ou possibilité de tirage à blanc / multiplicateur).
  - [ ] Afficher la table des probabilités pour la transparence utilisateur.
- [ ] Ajouter les cartes gagnées directement à la collection.

### Page de collection (`/collection`) — *Connecté uniquement*
- [ ] Afficher l'ensemble des cartes du jeu (cartes possédées en clair, cartes manquantes grisées/verrouillées pour montrer la progression façon album/musée).
- [ ] Afficher les statistiques de progression (ex. `X / Y cartes découvertes`, nombre total de doublons).
- [ ] Ajouter des filtres et tris (par rareté, catégorie, possédées / manquantes, nombre d'exemplaires, recherche par nom).
- [ ] Ajouter une modale / fiche détaillée au clic sur une carte (illustration, description historique/musée, rareté, stats, valeur en points).
- [ ] Permettre de défausser des cartes (notamment les doublons) directement depuis la collection pour convertir en points utilisables au casino.

---

## 4. Transversal — Défis Nuit de l'Info 2026

- [ ] **All in sur l'expérience utilisateur** : soigner les mécaniques casino, animations, lisibilité, navigation clavier et accessibilité (contrastes, `aria-*`, focus).
- [ ] **Conforme by design** : pages légales fidèles au fonctionnement réel (mentions légales, politique de confidentialité), gestion du consentement/traceurs, partage social et mesure d'audience conformes.
- [ ] **Faire revenir une mascotte d'antan** : intégrer un compagnon d'interface rétro contextuel (aide dans le gacha, conseils au casino ou visite du musée) non intrusif et désactivable.
- [ ] **GreenSkill** : concevoir le *skill* IA d'éco-conception et l'appliquer pour optimiser le code (pas de boucles/requêtes superflues, animations sobres).
- [ ] **Le dRAMe de la pénurie** : veiller à la sobriété mémoire (lazy loading, assets optimisés, pas de fuites mémoire sur les timers/animations).

---

## 5. Vérifications finales

- [ ] Exécuter `npm run lint` sans erreur.
- [ ] Exécuter `npm run build` sans erreur TypeScript ni Vite.
- [ ] Tester tous les parcours dans le conteneur Docker (accueil → login → gacha + cooldown → collection + défausse → casino + tirage).
