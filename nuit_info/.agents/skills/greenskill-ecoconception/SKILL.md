---
name: greenskill-ecoconception
description: Guide et checklist d'éco-conception logicielle et de sobriété matérielle (GreenSkill & Le dRAMe de la pénurie) pour l'application Musée des réussites de l'Humanité (React, Vite, Three.js, Firebase).
---

# GreenSkill — Éco-conception & Sobriété matérielle

Ce *skill* formalise les règles d'éco-conception numérique appliquées dans le projet **Musée des réussites de l'Humanité** (*Les castordevs*, Nuit de l'Info 2026) pour réduire l'empreinte réseau, CPU et mémoire vive (RAM/VRAM), afin de prolonger la durée de vie des terminaux modestes.

## 1. Bundle & Données (Zéro chargement inutile au démarrage)

- **Séparer les métadonnées des gros jeux de données :** ne jamais importer statiquement un catalogue volumineux (`src/data/cards.json`, 4,76 Mo) depuis une page d'entrée (`Home.tsx`, `Header.tsx`, `AccountModal.tsx`).
  - Utiliser `src/data/catalogMeta.ts` + `src/data/featuredCards.json` (~5 ko) pour les compteurs et les 18 cartes mises en avant.
- **Fragmenter et charger paresseusement :** découper les données par domaine fonctionnel (`src/data/shards/<categorie>.json`, 13 fragments de 177 à 456 ko) chargés dynamiquement via `loadCatalog()` / `loadCategoryShard()` uniquement sur `/gacha`, `/collection` et `/casino`.
- **Découper le code par route et par dépendance lourde :**
  - `React.lazy` + `Suspense` sur toutes les pages (`src/App.tsx`).
  - Isolation des paquets tiers (`vendor-react`, `vendor-firebase-auth`, `vendor-firebase-firestore`, `vendor-three`) dans `vite.config.ts`.

## 2. Sobriété mémoire (RAM & WebGL — « Le dRAMe de la pénurie »)

- **Pagination stricte des listes :** limiter le rendu DOM à **48 cartes par page** dans `src/pages/Collection.tsx` plutôt que d'afficher 15 000 nœuds DOM.
- **Libération explicite des ressources GPU/WebGL :** dans `src/components/casino/CasinoScene3D.tsx`, enregistrer toutes les géométries, matériaux et textures dans `disposables` et appeler `.dispose()` + `renderer.dispose()` + `cancelAnimationFrame(rafId)` au démontage du composant.
- **Mémoïsation sans fuite :** conserver uniquement les caches nécessaires et annuler les listeners (`window`, `document`, `onSnapshot`, `MutationObserver`) dans les fonctions de nettoyage `useEffect`.

## 3. Sobriété CPU & Réseau

- **Minuteurs conditionnels :**
  - Le timer de recharge Gacha (`src/pages/Gacha.tsx`) ne tourne que lorsque `isRecharging === true` (réserve < 10).
  - La mascotte Henri (`src/components/Henri.tsx`) et le détecteur de blocage (`src/henri/useStuckDetector.ts`) vérifient `document.visibilityState === "visible"` pour ne rien calculer en arrière-plan.
- **Médias légers et synthèse locale :**
  - Effets sonores générés à la volée par Web Audio API (`src/utils/casinoAudio.ts`) : 0 fichier audio téléchargé.
  - Sprites de Henri en WebP léger (`public/henri/*.webp`), logo vectoriel inline (`src/components/OwlLogo.tsx`), police `Montserrat` auto-hébergée, zéro traceur tiers.
- **Cache HTTP & Compression :** compression gzip et en-têtes `Cache-Control: immutable` sur `/assets/` dans `nginx.conf`.

## 4. Checklist de vérification avant livraison

1. Lancer `npm run build` et vérifier que le chunk d'entrée `index-*.js` reste léger (< 100 ko minifié) et qu'aucun fragment de données lourd n'est chargé sur `/`.
2. Vérifier que chaque `setInterval`, `setTimeout`, `requestAnimationFrame` et instance Three.js dispose d'un cleanup dans `useEffect`.
3. Vérifier la prise en charge de `prefers-reduced-motion` (`src/pages/Gacha.tsx`, `src/components/Henri.tsx`, `src/components/casino/CasinoScene3D.tsx`).
4. Pour analyser ou optimiser automatiquement une portion de code (sur ce projet ou tout autre dépôt), utiliser le *skill* générique [`greenskill-analyser`](../greenskill-analyser/SKILL.md) (commande `/greenskill-analyser` ou demande *« réduis la consommation de … »*).
