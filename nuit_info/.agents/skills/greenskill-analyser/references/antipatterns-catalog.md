# Catalogue des anti-patrons de surconsommation — GreenSkill

Référence multi-langages des structures provoquant une surconsommation de CPU, RAM, I/O ou GPU, avec leur correction sobre.

## 1. CPU & Complexité algorithmique

| Anti-patron | Langage / Stack | Pourquoi ça surconsomme | Correction sobre |
| :--- | :--- | :--- | :--- |
| Concaténation `s += x` en boucle | C#, Java, Go, Python, JS | Réallocation $O(N^2)$ de chaînes immuables + pression GC | `StringBuilder` (C#/Java), `strings.Builder` (Go), `"".join(parts)` (Python), `parts.push()` + `join("")` (JS) |
| `.filter()` / `.find()` / `.includes()` dans une boucle ou fonction chaude | JS/TS, C# LINQ, Python | Complexité $O(K \cdot N)$ ou $O(N^2)$ + allocations de tableaux intermédiaires | Pré-indexer une fois dans `Map` / `Set` / `Dictionary` ($O(1)$ par recherche) |
| `.toLowerCase()` + concaténation dans `.filter()` sur N > 1000 à chaque frappe | React / TS | Alloue $2N$ chaînes temporaires à chaque événement clavier | Pré-calculer l'index normalisé une fois + *debounce* (150–250 ms) |
| `new RegExp(...)` / `re.compile(...)` / `new Regex(...)` dans une boucle | JS/TS, Python, C# | Recompile l'automate fini à chaque itération | Extraire la regex en constante de module (`static readonly`) |
| `useMemo` dépendant d'un objet global (`profile`) alors qu'un seul sous-champ est utilisé | React | Recalcule un tri/filtre coûteux à chaque mise à jour non liée | Extraire les dépendances primitives ou ne recalculer que si le filtre concerné l'exige |
| Raycasting sur toute la scène (`scene.children, true`) à chaque `pointermove` | Three.js | Teste l'intersection sur des centaines de maillages décoratifs / particules | Maintenir une liste `interactiveTargets` restreinte aux objets cliquables |

## 2. Mémoire (RAM, VRAM, GC)

| Anti-patron | Langage / Stack | Pourquoi ça surconsomme | Correction sobre |
| :--- | :--- | :--- | :--- |
| Import statique d'un gros JSON/catalogue dans le bundle d'entrée | Vite / Webpack / React | Télécharge, parse et alloue plusieurs Mo en RAM même sur la page d'accueil | Fragmenter par domaine (*shards*) + `import()` dynamique à la demande |
| Rendu complet d'une liste de > 100 items dans le DOM | React / HTML | Des milliers de nœuds DOM, styles et layout coûteux | Pagination stricte (ex. 48 items) ou virtualisation (`windowing`) |
| Ressources Three.js / WebGL non libérées au démontage | Three.js | Fuites VRAM/GPU irréversibles lors des navigations SPA | Tracker géométries, matériaux et textures et appeler `.dispose()` + `renderer.dispose()` |
| `setInterval`, `MutationObserver`, listeners non nettoyés | DOM / React | Fuites mémoire + réveils CPU continus après démontage | Toujours retourner une fonction de cleanup dans `useEffect` |
| Thread POSIX créé avec taille de pile par défaut par requête courte | C / POSIX | Surconsommation mémoire virtuelle/résidente et coût de création | Utiliser un `pthread_attr_setstacksize` minimal (ex. 64 Ko) ou un pool de threads |

## 3. Entrées / Sorties (Réseau, BDD, Disque)

| Anti-patron | Langage / Stack | Pourquoi ça surconsomme | Correction sobre |
| :--- | :--- | :--- | :--- |
| Appels HTTP / service web / BDD dans une boucle (`for ... await fetch/getDoc`) | Tous / REST / SQL / Firestore | Latence cumulée, handshakes TLS, surconsommation serveur et batterie radio | Regrouper : `writeBatch`, requêtes `IN`, endpoints batch, `Promise.all` borné |
| Re-fetch complet à chaque changement de route alors qu'un listener temps réel existe | React / Firebase | Lectures réseau et parsing JSON redondants à chaque clic de navigation | Dédupliquer les promesses en vol + réutiliser le cache/abonnement actif (`onSnapshot`) |
| Boucle `read()` + `write()` en espace utilisateur pour servir des fichiers statiques | C / Serveur HTTP | Double copie noyau ↔ espace utilisateur à chaque bloc | Utiliser `sendfile(2)` (transfert zéro-copie dans le noyau Linux) |
| Absence de compression ou de cache longue durée sur assets hashés | Nginx / HTTP | Re-téléchargement répété des mêmes octets sur le réseau | Pré-compression `gzip -9` / `brotli` + `Cache-Control: public, max-age=31536000, immutable` |

## 4. GPU, Énergie & Arrière-plan

| Anti-patron | Langage / Stack | Pourquoi ça surconsomme | Correction sobre |
| :--- | :--- | :--- | :--- |
| Boucle `requestAnimationFrame` active onglet caché ou scène masquée | WebGL / Canvas / Three.js | Maintient le GPU/CPU éveillé à 60–144 FPS pour des frames invisibles | Suspendre sur `document.visibilityState === "hidden"` et réduire/figer si modale opaque ou `prefers-reduced-motion` |
| `setInterval` de polling/horloge actif sans besoin | React / JS | Empêche le processeur d'entrer en état basse consommation (C-states) | Conditionner le timer à l'état utile (`isRecharging && visible`) |
