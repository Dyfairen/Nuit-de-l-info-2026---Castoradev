# Rapport de restitution — Défi GreenSkill (Éco-conception & Skill IA)

> **Équipe :** Les castordevs (ENSIBS) — Nuit de l'Info 2026  
> **Porteur du défi :** IUT de Villetaneuse / Université Sorbonne Paris Nord  
> **Projet open source analysé :** *Musée des réussites de l'Humanité* (`Nuit-de-l-info-2026---Castoradev`, TypeScript / React 19 / Three.js / Firebase / Serveur HTTP C11)

---

## 1. Le Skill IA livré (`/greenskill-analyser`)

Le *skill* est conçu au format standard des **Claude Skills** (divulgation progressive en 3 fichiers) et stocké dans :

- [`.claude/skills/greenskill-analyser/SKILL.md`](../../.claude/skills/greenskill-analyser/SKILL.md) (et miroir dans [`.agents/skills/greenskill-analyser/SKILL.md`](../../.agents/skills/greenskill-analyser/SKILL.md))
- [`.claude/skills/greenskill-analyser/references/antipatterns-catalog.md`](../../.claude/skills/greenskill-analyser/references/antipatterns-catalog.md) — catalogue multi-langages (C#, Java, Go, Python, JS/TS, React, Three.js, SQL/Firestore, C/POSIX)
- [`.claude/skills/greenskill-analyser/references/token-roi-protocol.md`](../../.claude/skills/greenskill-analyser/references/token-roi-protocol.md) — protocole de mesure Avant/Après et calcul du seuil de rentabilité en tokens

### Déclenchement
- **Explicite :** `/greenskill-analyser [fichier ou module]`
- **Implicite (langage naturel) :** *« réduis la consommation de [portion de code] »*, *« optimise l'impact écologique de … »*, *« analyse la consommation de … »*

### Protocole d'exécution en 4 phases
1. **Détection ciblée** (CPU/complexité, RAM/VRAM, I/O réseau/disque, boucles GPU/arrière-plan) avec lecture économe en tokens.
2. **Priorisation par ROI** (impact ressource vs risque de régression).
3. **Correction sobre et idiomatique** + vérification (`lint`, `tsc`, `build`, compilation C).
4. **Restitution chiffrée** (Avant/Après reproductible + bilan tokens vs gains).

---

## 2. Application sur projet open source : Audit & Corrections réalisées

L'invocation du *skill* sur le dépôt open source **Musée des réussites de l'Humanité** (15 000 cartes, 13 galeries, scène WebGL Three.js, synchronisation Firestore et micro-serveur HTTP statique en C11) a permis de détecter **5 foyers concrets de surconsommation** en complément des optimisations architecturales déjà en place (fragmentation du catalogue de 4,76 Mo en 13 *shards* lazy-loadés).

| # | Localisation | Anti-patron détecté | Correction appliquée | Couche |
| :-: | :--- | :--- | :--- | :--- |
| **1** | [`src/lib/gacha.ts`](../../src/lib/gacha.ts) (`drawGachaCard`) | **Double scan linéaire $O(N)$** (`CARDS.filter` × 2 sur 15 000 cartes) à chaque carte tirée → **150 000 itérations + 10 tableaux temporaires par pack de 5 cartes** | Pré-indexation paresseuse `Map<RarityId, Card[]>` + liste de repli construite une fois ; tirage en **$O(1)$** avec zéro allocation | CPU & Heap/GC |
| **2** | [`src/pages/Collection.tsx`](../../src/pages/Collection.tsx) (`filteredCards`) | **Allocations répétées sur chemin chaud** (`${nom} ${description} ...`.toLowerCase() sur 15 000 cartes à **chaque frappe clavier**), sans *debounce*, et recalcul complet dès que `coins` change | Cache `WeakMap<Card, string>` des chaînes normalisées + *debounce* `150 ms` + dépendance restreinte à `profile?.collection` | CPU & Heap/GC |
| **3** | [`src/components/Header.tsx`](../../src/components/Header.tsx) & [`src/store/profileRepo.ts`](../../src/store/profileRepo.ts) | **Lectures réseau Firestore redondantes** : `getCurrentProfile()` exécuté à chaque changement de route (`[location.pathname]`) et à chaque transaction alors que `onSnapshot` (`subscribeToProfile`) est actif | Suppression de `[location.pathname]`, cache mémoire `getCachedProfile()` + déduplication des promesses concurrentes `inFlightEnsureByUid` | Réseau / I/O BDD |
| **4** | [`src/components/casino/CasinoScene3D.tsx`](../../src/components/casino/CasinoScene3D.tsx) | **Boucle WebGL continue à 60–144 FPS** même onglet masqué ou sous modale 2D ouverte, sans prise en compte de `prefers-reduced-motion` ; raycasting sur **toute la scène** (`scene.children, true`) à chaque `pointermove` | Pause sur `visibilityState === "hidden"`, throttling ~15 FPS sous modale 2D immobile, respect de `prefers-reduced-motion`, et raycasting restreint à `interactiveTargets` | GPU, CPU & Batterie |
| **5** | [`docker/server.c`](../../docker/server.c) (`stream_raw_file`, `accepts_gzip`, `main`) | Boucle `read()` + `write_all()` en espace utilisateur (double copie noyau ↔ user), copie de chaque ligne d'en-tête dans `buf[512]`, taille de pile par défaut sur `pthread_create` | Transfert zéro-copie via **`sendfile(2)`** sous Linux, comparaison d'en-tête in-place sans tampon `mem_casestr`, `pthread_attr_setstacksize(..., 64 * 1024)` | I/O Disque/Réseau & RAM |

---

## 3. Mesures reproductibles (Avant vs Après)

Les mesures CPU/mémoire JS sont exécutées sur le jeu réel de **15 000 cartes** (`src/data/cards.json`) via :

```bash
npm run greenskill:bench
```

### 3.1 Résultats mesurés (Node.js sur les 15 000 cartes réelles)

| Scénario mesuré (`scripts/benchmark-greenskill.mjs`) | Avant | Après | Gain mesuré |
| :--- | :---: | :---: | :---: |
| **Gacha — 1 000 packs (5 000 tirages)** | **2 301,09 ms** | **3,23 ms** *(dont 1,85 ms d'index + 1,38 ms de tirages)* | **×712,5** global (**×1 664,1** sur les tirages seuls), checksum identique |
| **Recherche Collection — 10 recherches (65 frappes vs 15 évaluations *debounced* + `WeakMap`)** | **478,77 ms** *(~1,95 M de chaînes allouées)* | **60,27 ms** *(15 000 chaînes indexées une seule fois)* | **×7,9** temps CPU ; **-99,2 %** d'allocations de chaînes |
| **Chunk d'entrée initial (`npm run build`)** | ~5,73 Mo *(avant sharding)* | **84,44 ko** minifié (**29,71 ko gzip**) | **-98,5 %** de JS initial téléchargé |
| **Compilation C11 (`docker/server.c` `-std=c11 -Os -Wall -Wextra -Werror`)** | 0 erreur | 0 erreur (avec `sendfile(2)` zéro-copie & stack 64 ko) | Transfert noyau direct sur Linux |

### 3.2 Gains structurels supplémentaires (Réseau & GPU)
- **Réseau Firestore (`Header` + `profileRepo`) :** sur une session type de 10 navigations + 5 tirages/défausses, suppression de **~20 à 30 requêtes `getDoc` Firestore redondantes** (le flux temps réel `onSnapshot` et le cache local `getCachedProfile()` servent l'état sans requête supplémentaire).
- **WebGL (`CasinoScene3D.tsx`) :** **100 % des frames GPU évitées** lorsque l'onglet est caché (`visibilityState === "hidden"`), et **~75 % de frames évitées** (60 FPS → 15 FPS) pendant les phases de jeu dans les modales 2D (Blackjack, Roulette, Machine à sous hors spin).

---

## 4. Évaluation : Coût en tokens vs Gain sur la consommation du code

### 4.1 Empreinte en tokens du *skill* (`npm run greenskill:bench`)

| Fichier du skill | Caractères | Mots | Tokens estimés (`chars / 4`) |
| :--- | :---: | :---: | :---: |
| `.claude/skills/greenskill-analyser/SKILL.md` | 5 324 | 719 | **1 331** |
| `.claude/skills/greenskill-analyser/references/antipatterns-catalog.md` | 4 800 | 778 | **1 200** |
| `.claude/skills/greenskill-analyser/references/token-roi-protocol.md` | 2 839 | 428 | **710** |
| **Total skill complet** | **12 963** | **1 925** | **3 241 tokens** |

### 4.2 Coût total de l'analyse sur ce projet
Lors d'un appel `/greenskill-analyser` ciblé (lecture sélective par plages de lignes, sans charger les fichiers de données JSON) :
- **Entrée (`tokens_in`) :** ~3 241 tokens (skill + références) + ~9 500 tokens (extraits ciblés de `gacha.ts`, `Collection.tsx`, `Header.tsx`, `profileRepo.ts`, `CasinoScene3D.tsx`, `server.c`) ≈ **12 741 tokens**.
- **Sortie (`tokens_out`) :** ~2 800 tokens (diagnostic, patchs, vérification) ≈ **2 800 tokens**.
- **Total inférence :** **~15 541 tokens** (ordre de grandeur énergétique conservateur basé sur les mesures publiques d'inférence LLM ~0,3–0,75 mWh/token : **~4,7 à 11,7 Wh** au total pour tout l'audit + corrections, soit l'équivalent d'environ **15 à 40 minutes d'ampoule LED 20 W**).

### 4.3 Seuil de rentabilité ($N_{\text{éq}}$)
Sur la seule base des **optimisations mesurées par session utilisateur active** (client + réseau + GPU) :
1. **Économie CPU Gacha + Collection :** ~2,30 ms gagnées par pack + ~418 ms par session de recherche active (~0,42 s de CPU cœur actif à ~10 W ≈ **1,17 mWh**).
2. **Économie GPU WebGL (`CasinoScene3D`) :** passer de 60 FPS à 15 FPS pendant 3 minutes de jeu en modale 2D + mise en pause onglet caché économise ~3–5 W de puissance GPU/SoC sur 3 min (**~150 à 250 mWh** par session casino).
3. **Économie réseau Firestore & serveur C (`sendfile` + cache + sharding) :** suppression de ~20 lectures Firestore et ~5 Mo de transfert évité sur l'accueil (**~5 à 20 mWh** bout-en-bout réseau + datacenter par visite).

En retenant une estimation **très conservatrice** de **$\Delta E_{\text{exec}} \approx 100\text{ mWh}$ (0,1 Wh) économisés par session complète** (et en prenant la borne haute de coût IA $E_{\text{IA}} \approx 11,7\text{ Wh}$) :

$$N_{\text{éq}} = \left\lceil \frac{11{,}7\text{ Wh}}{0{,}1\text{ Wh/session}} \right\rceil = \mathbf{117\text{ sessions}}$$

**Conclusion :** Dès **~120 sessions utilisateurs** (ou quelques dizaines de minutes d'utilisation sur un déploiement public / en classe), l'énergie consommée par les **15 541 tokens** du *skill* IA est **entièrement remboursée** ; au-delà, chaque exécution supplémentaire génère un **gain énergétique net positif** et prolonge la durée de vie des terminaux modestes.
