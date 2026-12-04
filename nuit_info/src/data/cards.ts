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
  // Machine à sous (4 cartes uniques légendaires selon le palier de mise)
  "N1-NUM-0004": "slot",
  "N1-NUM-0027": "slot",
  "N2-EUR-0037": "slot",
  "N2-NUM-0036": "slot",
  // Blackjack (4 cartes uniques légendaires selon le palier de mise)
  "N2-NUM-0001": "blackjack",
  "N2-NUM-0011": "blackjack",
  "N2-SCI-0023": "blackjack",
  "N1-ECO-0013": "blackjack",
  // Roulette américaine (4 cartes uniques légendaires selon le palier de mise)
  "N1-SCI-0032": "roulette",
  "N1-SCI-0045": "roulette",
  "N2-ESP-0026": "roulette",
  "N2-SCI-0019": "roulette",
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
      valeurCoinsDefausse: RARITIES[rarete].valeurCoinsDefausse,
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

/** Cartes uniques phares (compatibilité affichage par jeu). */
export const CASINO_EXCLUSIVE_CARDS: Record<CasinoGameId, Card> = {
  slot: CARDS_BY_ID.get("N1-NUM-0004")!,
  blackjack: CARDS_BY_ID.get("N2-NUM-0001")!,
  roulette: CARDS_BY_ID.get("N1-SCI-0032")!,
};

export interface CasinoUniqueTier {
  card: Card;
  minBet: number;
}

/** Toutes les cartes uniques légendaires obtenables au casino selon la mise minimale en coins. */
export const CASINO_UNIQUE_TIERS: Record<CasinoGameId, readonly CasinoUniqueTier[]> = {
  slot: [
    { card: CARDS_BY_ID.get("N1-NUM-0004")!, minBet: 1 },
    { card: CARDS_BY_ID.get("N1-NUM-0027")!, minBet: 25 },
    { card: CARDS_BY_ID.get("N2-EUR-0037")!, minBet: 50 },
    { card: CARDS_BY_ID.get("N2-NUM-0036")!, minBet: 100 },
  ],
  blackjack: [
    { card: CARDS_BY_ID.get("N2-NUM-0001")!, minBet: 1 },
    { card: CARDS_BY_ID.get("N2-NUM-0011")!, minBet: 25 },
    { card: CARDS_BY_ID.get("N2-SCI-0023")!, minBet: 50 },
    { card: CARDS_BY_ID.get("N1-ECO-0013")!, minBet: 100 },
  ],
  roulette: [
    { card: CARDS_BY_ID.get("N1-SCI-0032")!, minBet: 1 },
    { card: CARDS_BY_ID.get("N1-SCI-0045")!, minBet: 25 },
    { card: CARDS_BY_ID.get("N2-ESP-0026")!, minBet: 50 },
    { card: CARDS_BY_ID.get("N2-SCI-0019")!, minBet: 100 },
  ],
};

/** Liste plate de toutes les cartes uniques légendaires du casino. */
export const ALL_CASINO_UNIQUE_CARDS: readonly (CasinoUniqueTier & { game: CasinoGameId })[] = (
  ["slot", "blackjack", "roulette"] as const
).flatMap((game) => CASINO_UNIQUE_TIERS[game].map((tier) => ({ ...tier, game })));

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
