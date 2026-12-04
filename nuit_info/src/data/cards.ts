// Catalogue complet des 15 000 cartes Wikimaster (2006–2046) généré depuis
// "Wikimaster — 10 000 innovations.xlsx" via `npm run import:cards`.

import rawCatalog from "./cards.json";
import { RARITIES, type RarityId } from "./rarities";
import type { Card, CardAvailability, CardStats, CardStatus, CasinoGameId, CategoryId } from "./types";

type CompactCardRow = [
  id: string,
  nom: string,
  imageUrl: string,
  annee: string,
  catIdx: number,
  rarIdx: number,
  dispIdx: number,
  statIdx: number,
  origine: string,
  description: string,
];

interface CompactCatalog {
  categories: CategoryId[];
  rarities: RarityId[];
  availabilities: CardAvailability[];
  statuses: CardStatus[];
  rows: CompactCardRow[];
}

const CATEGORY_ICONS: Record<CategoryId, string> = {
  ecologie: "🌱",
  europe: "🇪🇺",
  defense: "🛡️",
  sante: "🩺",
  numerique: "💻",
  espace: "🚀",
  energie: "⚡",
  mobilite: "🚆",
  alimentation: "🌾",
  societe: "🏛️",
  science: "⚛️",
  inventeurs: "🔧",
  hasards: "✨",
};

const RARITY_STAT_BOUNDS: Record<RarityId, [min: number, max: number]> = {
  commune: [35, 75],
  rare: [50, 85],
  epique: [62, 92],
  legendaire: [75, 98],
  futur: [70, 100],
};

const CASINO_EXCLUSIVE_IDS: Record<string, CasinoGameId> = {
  "N1-NUM-0004": "slot",
  "N2-NUM-0001": "blackjack",
  "N1-SCI-0032": "roulette",
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function computeDeterministicStats(id: string, rarete: RarityId): CardStats {
  const [min, max] = RARITY_STAT_BOUNDS[rarete];
  const span = max - min + 1;
  const h1 = hashSeed(id);
  const h2 = hashSeed(`${id}:inn`);
  const h3 = hashSeed(`${id}:por`);
  return {
    impact: min + (h1 % span),
    innovation: min + (h2 % span),
    portee: min + (h3 % span),
  };
}

const catalog = rawCatalog as CompactCatalog;

/** Catalogue complet des 15 000 cartes Wikimaster. */
export const CARDS: readonly Card[] = catalog.rows.map(
  ([id, nom, imageUrl, annee, catIdx, rarIdx, dispIdx, statIdx, origine, description]) => {
    const categorie = catalog.categories[catIdx];
    const rarete = catalog.rarities[rarIdx];
    const disponible = catalog.availabilities[dispIdx];
    const statut = catalog.statuses[statIdx];
    const yearNum = Number.parseInt(annee, 10);
    const prospective = statut === "imagine" || (Number.isFinite(yearNum) && yearNum > 2026);
    const casinoExclusive = CASINO_EXCLUSIVE_IDS[id];

    const card: Card = {
      id,
      nom,
      description,
      annee,
      categorie,
      rarete,
      illustration: CATEGORY_ICONS[categorie],
      imageUrl: imageUrl || undefined,
      origine: origine || undefined,
      statut,
      disponible,
      statistiques: computeDeterministicStats(id, rarete),
      valeurPointsDefausse: RARITIES[rarete].valeurPointsDefausse,
    };

    if (prospective) card.prospective = true;
    if (casinoExclusive) card.casinoExclusive = casinoExclusive;

    return card;
  },
);

export const CARDS_BY_ID: ReadonlyMap<string, Card> = new Map(CARDS.map((c) => [c.id, c]));

export function getCard(id: string): Card | undefined {
  return CARDS_BY_ID.get(id);
}

/** Cartes uniques exclusives gagnables dans chaque zone du casino. */
export const CASINO_EXCLUSIVE_CARDS: Record<CasinoGameId, Card> = {
  slot: CARDS_BY_ID.get("N1-NUM-0004")!,
  blackjack: CARDS_BY_ID.get("N2-NUM-0001")!,
  roulette: CARDS_BY_ID.get("N1-SCI-0032")!,
};

/** Deck de départ de 12 cartes (10 modèles distincts + 2 doublons) issu de Wikimaster. */
export const STARTER_DECK_COLLECTION: Readonly<Record<string, number>> = {
  "N1-ECO-0001": 2,
  "N1-ECO-0002": 1,
  "N1-ECO-0005": 1,
  "N1-ECO-0006": 1,
  "N1-ECO-0009": 1,
  "N1-ENE-0001": 1,
  "N1-ESP-0037": 1,
  "N2-ESP-0001": 2,
  "N2-ESP-0005": 1,
  "N1-SOC-0015": 1,
};
