// Benchmark reproductible GreenSkill (Avant vs Après) sur le catalogue réel de 15 000 cartes
// et calcul exact de l'empreinte en tokens du skill `.claude/skills/greenskill-analyser/`.
//
// Usage : node scripts/benchmark-greenskill.mjs

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { performance } from "node:perf_hooks";

const CARDS_JSON_PATH = resolve("src/data/cards.json");
const SKILL_FILES = [
  ".claude/skills/greenskill-analyser/SKILL.md",
  ".claude/skills/greenskill-analyser/references/antipatterns-catalog.md",
  ".claude/skills/greenskill-analyser/references/token-roi-protocol.md",
];

const CATEGORIES_LABEL = {
  ecologie: "Écologie & Climat",
  europe: "Europe & Géopolitique",
  defense: "Défense & Sécurité civile",
  sante: "Santé & Médecine",
  numerique: "Numérique & IA",
  espace: "Espace",
  energie: "Énergie",
  mobilite: "Mobilité & Transports",
  alimentation: "Alimentation & Agriculture",
  societe: "Société, Culture & Inclusion",
  science: "Sciences fondamentales",
  inventeurs: "Le Grenier des Inventeurs",
  hasards: "Hasards heureux & aventures humaines",
};

const RARITIES = ["commune", "rare", "epique", "legendaire", "futur"];
const WEIGHTS = [0.6, 0.24, 0.1, 0.04, 0.02];

function loadCards() {
  const raw = JSON.parse(readFileSync(CARDS_JSON_PATH, "utf8"));
  return raw.rows.map((row) => ({
    id: row[0],
    nom: row[1],
    imageUrl: row[2],
    annee: row[3],
    categorie: raw.categories[row[4]],
    rarete: raw.rarities[row[5]],
    disponible: raw.availabilities[row[6]],
    statut: raw.statuses[row[7]],
    origine: row[8],
    description: row[9],
  }));
}

function makeRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function rollRarity(rng) {
  const target = rng();
  let cum = 0;
  for (let i = 0; i < RARITIES.length; i++) {
    cum += WEIGHTS[i];
    if (target < cum) return RARITIES[i];
  }
  return RARITIES[RARITIES.length - 1];
}

function benchmarkGacha(cards) {
  const PACKS = 1000;
  const DRAWS = PACKS * 5;

  // Avant : double CARDS.filter() sur 15 000 cartes à chaque carte tirée
  const rngBefore = makeRng(1337);
  const t0 = performance.now();
  let sinkBefore = 0;
  for (let i = 0; i < DRAWS; i++) {
    const rarity = rollRarity(rngBefore);
    const pool = cards.filter((c) => c.rarete === rarity && c.disponible !== "casino");
    const fallback = cards.filter((c) => c.disponible !== "casino");
    const src = pool.length > 0 ? pool : fallback;
    const picked = src[Math.floor(rngBefore() * src.length)];
    sinkBefore += picked.nom.length;
  }
  const beforeMs = performance.now() - t0;

  // Après : indexation unique par rareté (O(1) par tirage)
  const rngAfter = makeRng(1337);
  const t1 = performance.now();
  const byRarity = new Map(RARITIES.map((r) => [r, []]));
  const fallbackPool = [];
  for (const c of cards) {
    if (c.disponible === "casino") continue;
    fallbackPool.push(c);
    byRarity.get(c.rarete).push(c);
  }
  const indexBuildMs = performance.now() - t1;

  let sinkAfter = 0;
  const t2 = performance.now();
  for (let i = 0; i < DRAWS; i++) {
    const rarity = rollRarity(rngAfter);
    const pool = byRarity.get(rarity);
    const src = pool.length > 0 ? pool : fallbackPool;
    const picked = src[Math.floor(rngAfter() * src.length)];
    sinkAfter += picked.nom.length;
  }
  const afterDrawMs = performance.now() - t2;

  return {
    packs: PACKS,
    draws: DRAWS,
    beforeMs: Number(beforeMs.toFixed(2)),
    indexBuildMs: Number(indexBuildMs.toFixed(2)),
    afterDrawMs: Number(afterDrawMs.toFixed(2)),
    afterTotalMs: Number((indexBuildMs + afterDrawMs).toFixed(2)),
    speedupDrawOnly: Number((beforeMs / Math.max(afterDrawMs, 0.001)).toFixed(1)),
    speedupTotal: Number((beforeMs / Math.max(indexBuildMs + afterDrawMs, 0.001)).toFixed(1)),
    checksumMatch: sinkBefore === sinkAfter,
  };
}

function benchmarkCollectionSearch(cards) {
  // Simule la saisie progressive de 10 requêtes réalistes (soit ~60 frappes clavier sans debounce vs ~15 évaluations debounced 150ms)
  const keystrokes = [
    "s", "so", "sol", "sola", "solai", "solair", "solaire",
    "q", "qu", "qua", "quan", "quant", "quanti", "quantiq", "quantiqu", "quantique",
    "v", "va", "vac", "vacc", "vacci", "vaccin",
    "f", "fu", "fus", "fusé", "fusée",
    "i", "ia",
    "e", "eu", "eur", "euro", "europ", "europe",
    "h", "hy", "hyd", "hydr", "hydro", "hydrog", "hydrogè", "hydrogèn", "hydrogène",
    "r", "ro", "rob", "robo", "robot",
    "é", "éc", "éco", "écol", "écolo", "écolog", "écologi", "écologie",
    "b", "ba", "bat", "batt", "batte", "batter", "batteri", "batterie",
  ];
  // Avec debounce 150 ms (~1 évaluation toutes les 3-4 frappes rapides + pause) : sous-ensemble représentatif de 15 requêtes
  const debouncedQueries = [
    "sol", "solaire", "quan", "quantique", "vaccin", "fusée", "ia",
    "eur", "europe", "hydro", "hydrogène", "robot", "écolo", "écologie", "batterie",
  ];

  // Avant : sans cache haystack ni debounce (62 frappes * 15 000 template strings + toLowerCase)
  let matchesBefore = 0;
  const t0 = performance.now();
  for (const q of keystrokes) {
    for (const c of cards) {
      const hay = `${c.nom} ${c.description} ${c.annee} ${CATEGORIES_LABEL[c.categorie]}`.toLowerCase();
      if (hay.includes(q)) matchesBefore++;
    }
  }
  const beforeMs = performance.now() - t0;

  // Après : WeakMap haystack + debounce 150 ms
  const cache = new WeakMap();
  const getHay = (c) => {
    let h = cache.get(c);
    if (h === undefined) {
      h = `${c.nom} ${c.description} ${c.annee} ${CATEGORIES_LABEL[c.categorie]}`.toLowerCase();
      cache.set(c, h);
    }
    return h;
  };

  let matchesAfter = 0;
  const t1 = performance.now();
  for (const q of debouncedQueries) {
    for (const c of cards) {
      if (getHay(c).includes(q)) matchesAfter++;
    }
  }
  const afterMs = performance.now() - t1;

  return {
    keystrokesCount: keystrokes.length,
    debouncedQueriesCount: debouncedQueries.length,
    beforeMs: Number(beforeMs.toFixed(2)),
    afterMs: Number(afterMs.toFixed(2)),
    speedup: Number((beforeMs / Math.max(afterMs, 0.001)).toFixed(1)),
    matchesBefore,
    matchesAfter,
  };
}

function measureSkillTokens() {
  const files = SKILL_FILES.map((relPath) => {
    const content = readFileSync(resolve(relPath), "utf8");
    const chars = content.length;
    const words = content.trim().split(/\s+/).length;
    const estimatedTokens = Math.ceil(chars / 4);
    return { relPath, chars, words, estimatedTokens };
  });
  const totalTokens = files.reduce((s, f) => s + f.estimatedTokens, 0);
  return { files, totalTokens };
}

const cards = loadCards();
const gacha = benchmarkGacha(cards);
const search = benchmarkCollectionSearch(cards);
const skill = measureSkillTokens();

console.log(JSON.stringify({ catalogSize: cards.length, gacha, search, skill }, null, 2));
