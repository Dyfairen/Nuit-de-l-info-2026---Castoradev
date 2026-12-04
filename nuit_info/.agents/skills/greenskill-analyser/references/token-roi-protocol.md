# Protocole de mesure & Bilan Coût en Tokens vs Gain — GreenSkill

Ce document définit la méthode rigoureuse pour évaluer si l'utilisation du *skill* IA est **écologiquement et économiquement rentable** (coût d'inférence IA vs économies cumulées à l'exécution).

## 1. Comptabilisation du coût en tokens

Séparer deux postes :
1. **Coût fixe du *skill*** : taille en tokens de `SKILL.md` (et uniquement des fichiers de référence effectivement chargés en contexte).
   - Approximation standard sans tokenizer dédié : `1 token ≈ 4 caractères` (ou `~0,75 mot`) sur du code/Markdown mixte, à mentionner explicitement comme estimation si `tiktoken`/API usage n'est pas disponible.
2. **Coût variable d'analyse & de correction** :
   - `tokens_in` : tokens du skill + extraits de code lus + prompt utilisateur.
   - `tokens_out` : tokens de diagnostic + patchs générés.
   - `tokens_total = tokens_in + tokens_out`.

### Ordre de grandeur énergétique de l'inférence LLM
D'après la littérature publique (Epoch AI, Jegham et al. 2025, EcoLogits) pour un LLM de classe *frontier* / *reasoning* moyen :
- Énergie par requête moyenne (~1 000 à 2 000 tokens) : **~0,3 à 1,5 Wh** (soit **~0,15 à 0,75 mWh / token** selon la taille du modèle, le batching et le matériel GPU).
- Dans le bilan, toujours **citer la fourchette d'hypothèse** et préférer la borne haute (conservatrice) pour ne pas surestimer la rentabilité du *skill*.

## 2. Mesure Avant / Après sur le code cible

Toujours exécuter un benchmark reproductible avant et après patch :
- **CPU** : `performance.now()` sur un scénario représentatif (ex. 1 000 tirages, 200 frappes de recherche) ; calculer `Δt (ms)` et facteur d'accélération (`×`).
- **Mémoire / GC** : `process.memoryUsage().heapUsed` ou `v8.getHeapStatistics()` (octets alloués évités par opération).
- **Réseau / I/O** : nombre de requêtes `getDoc` / HTTP / `read+write` syscalls évités par session, et octets transférés en moins.
- **GPU / Énergie client** : temps de frame WebGL / nombre de frames rendues à vide (onglet caché, modale ouverte, `prefers-reduced-motion`).

## 3. Calcul du seuil de rentabilité ($N_{\text{éq}}$)

Soit :
- $E_{\text{IA}}$ : énergie totale consommée par l'appel au *skill* IA (Wh).
- $\Delta E_{\text{exec}}$ : énergie économisée à **chaque exécution / session utilisateur** (Wh), calculée de façon conservatrice à partir du temps CPU/GPU économisé (ex. TDP actif moyen d'un cœur client/serveur ~5–15 W pour un PC portable, ou coût énergétique d'une requête réseau + lecture base de données ~0,0001–0,001 Wh).

$$N_{\text{éq}} = \left\lceil \frac{E_{\text{IA}}}{\Delta E_{\text{exec}}} \right\rceil$$

Plus $N_{\text{éq}}$ est faible devant l'audience réelle ou la fréquence d'exécution (CI, trafic web, serveur statique), plus l'investissement en tokens du *skill* IA est amorti rapidement.
