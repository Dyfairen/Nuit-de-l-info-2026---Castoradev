---
name: greenskill-analyser
description: >-
  Détecte et corrige les structures de code qui provoquent une surconsommation de
  ressources (CPU, mémoire RAM/VRAM, entrées/sorties disque et réseau, GPU,
  bundle). À activer dès que l'utilisateur demande « réduis la consommation de
  [portion de code / fichier] », « optimise l'impact écologique de ... »,
  « analyse la consommation de ... » ou invoque explicitement /greenskill-analyser.
argument-hint: "[fichier, dossier ou portion de code à analyser]"
---

# GreenSkill Analyser — Détection & Correction de Surconsommation de Ressources

Tu es un expert en **éco-conception logicielle** et en **sobriété matérielle**. Lorsque ce *skill* est activé (via `/greenskill-analyser` ou une demande comme *« réduis la consommation de … »*), applique systématiquement le protocole ci-dessous en **4 phases**, en privilégiant la frugalité (y compris dans ton propre usage de tokens : lis uniquement les portions ciblées avec `grep`/`rg` et plages de lignes).

## Phase 1 — Ciblage & Détection des anti-patrons

Inspecte le code ciblé (`$ARGUMENTS` ou la portion fournie par l'utilisateur) et recherche les **4 classes de surconsommation** détaillées dans [references/antipatterns-catalog.md](references/antipatterns-catalog.md) :

1. **CPU & Complexité algorithmique**
   - Concaténation de chaînes en boucle (`+=` en C#/Java/JS/Python au lieu de `StringBuilder`, `strings.Builder`, `''.join()`, `Array.join()`).
   - Scans linéaires répétés ($O(N^2)$ ou $O(K \cdot N)$) : `.filter()`, `.find()`, `.includes()`, `LINQ` ou requêtes répétées dans une boucle au lieu d'un index `Map` / `Set` / `Dictionary` pré-calculé.
   - Allocations répétées sur chemin chaud : construction de chaînes `.toLowerCase()`, compilation de `RegExp` / `Regex`, création de `DateTimeFormat` / `Intl` ou d'objets temporaires à chaque itération ou frappe clavier.
   - Travail UI non borné : absence de debounce sur recherche/scroll, `useMemo` invalidé par des dépendances trop larges, raycasting sur tout un graphe de scène au lieu des seuls objets interactifs.

2. **Mémoire (RAM, VRAM, GC)**
   - Chargement monolithique de gros catalogues/JSON au démarrage au lieu de fragmentation (*sharding*) et chargement paresseux (*lazy loading*).
   - Rendu DOM non paginé / non virtualisé de grandes listes (> 100 éléments).
   - Fuites de ressources : `setInterval`, `setTimeout`, `requestAnimationFrame`, `MutationObserver`, listeners `window`/`document`, abonnements BDD ou ressources WebGL/GPU (`BufferGeometry`, `Material`, `Texture`, `WebGLRenderer`) sans libération explicite (`.dispose()`).
   - Piles de threads ou buffers I/O surdimensionnés.

3. **Entrées / Sorties (Réseau, BDD, Disque)**
   - Appels réseau, HTTP, SQL ou NoSQL (Firestore, REST, GraphQL) en boucle (**problème N+1**) au lieu de regroupement (`writeBatch`, `WHERE IN`, `Promise.all`, DataLoader).
   - Requêtes réseau redondantes lors des transitions de navigation ou après écriture alors qu'un état/abonnement local existe déjà.
   - Copies inutiles noyau ↔ espace utilisateur (`read`/`write` en boucle au lieu de `sendfile`/`mmap`) ou absence de compression (`gzip`/`br`) et de cache HTTP (`Cache-Control: immutable`).

4. **GPU, Énergie & Boucles actives en arrière-plan**
   - Boucles `requestAnimationFrame` ou timers actifs lorsque l'onglet est caché (`document.visibilityState !== "visible"`), lorsque la scène 3D est masquée par une modale, ou lorsque `prefers-reduced-motion: reduce` est actif.

## Phase 2 — Priorisation par ROI (Gain vs Coût d'exécution & Tokens)

Classe chaque problème détecté selon :
- **Impact ressource estimé** : `Critique` (boucle chaude / réseau N+1 / GPU continu / fuite RAM), `Élevé` (allocations $O(N)$ par interaction), `Modéré` (micro-optimisation).
- **Coût de correction** : risque de régression et complexité du diff.
- Applique d'abord les corrections à fort gain et faible risque, sans altérer les contrats fonctionnels, la sécurité ni l'accessibilité.

## Phase 3 — Correction sobre & idiomatique

Pour chaque anti-patron retenu :
1. Explique brièvement **pourquoi** la structure surconsomme (complexité, allocations, I/O, GPU).
2. Applique la correction minimale et idiomatique au langage du projet (C#, TypeScript/React, Three.js, C, Python, SQL…).
3. Vérifie que les tests, le typage (`tsc`), le linter et le build passent après modification.

## Phase 4 — Restitution chiffrée (Avant / Après & Coût en tokens vs Gain)

Produis systématiquement un bilan structuré selon [references/token-roi-protocol.md](references/token-roi-protocol.md) :

1. **Tableau des anomalies détectées et corrigées** (`Fichier:Lignes`, `Anti-patron`, `Correction`, `Impact`).
2. **Mesures Avant / Après** (mesures réelles reproductibles : temps CPU, allocations/GC, nombre de requêtes réseau/I/O, taille de bundle ou FPS/GPU au repos). Ne jamais inventer de chiffre non mesuré : distinguer explicitement *mesuré* vs *estimé*.
3. **Bilan Coût en tokens vs Gain écologique** :
   - Tokens consommés par l'analyse (`tokens_in` + `tokens_out`) et empreinte énergétique associée.
   - Gain par exécution / session utilisateur (cycles CPU, RAM, octets réseau, énergie).
   - **Seuil de rentabilité ($N_{\text{éq}}$)** : nombre d'exécutions ou d'utilisateurs nécessaires pour amortir le coût de l'inférence IA.
