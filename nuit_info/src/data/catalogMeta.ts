// Métadonnées légères du catalogue (15 000 cartes, 18 cartes mises en avant) :
// permet d'afficher l'accueil, les mentions légales, la modale de compte et les sélecteurs
// sans télécharger ni allouer en RAM les 13 fragments complets du catalogue.

import featuredCatalog from "./featuredCards.json";
import { RARITIES, type RarityId } from "./rarities";
import type { Card, CardAvailability, CardStats, CardStatus, CasinoGameId, CategoryId } from "./types";

export type CompactCardRow = [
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

interface FeaturedCatalog {
  categories: CategoryId[];
  rarities: RarityId[];
  availabilities: CardAvailability[];
  statuses: CardStatus[];
  totalCards: number;
  rarityCounts: Record<RarityId, number>;
  rows: CompactCardRow[];
}

const featured = featuredCatalog as FeaturedCatalog;

export const CATEGORY_IDS: readonly CategoryId[] = featured.categories;
export const TOTAL_CARDS_COUNT: number = featured.totalCards;
export const RARITY_TOTAL_COUNTS: Readonly<Record<RarityId, number>> = featured.rarityCounts;

export const CATEGORY_ICONS: Record<CategoryId, string> = {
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

export const CASINO_EXCLUSIVE_IDS: Record<string, CasinoGameId> = {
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

const PREFIX_TO_CATEGORY: Record<string, CategoryId> = {
  ECO: "ecologie",
  EUR: "europe",
  DEF: "defense",
  SAN: "sante",
  NUM: "numerique",
  ESP: "espace",
  ENE: "energie",
  MOB: "mobilite",
  ALI: "alimentation",
  SOC: "societe",
  SCI: "science",
  LEP: "inventeurs",
  HAS: "hasards",
};

const CARD_ID_REGEX = /^N[1-4]-[A-Z]{3}-\d{4}$/;

export function isValidCardIdFormat(cardId: string): boolean {
  return CARD_ID_REGEX.test(cardId);
}

export function categoryFromCardId(cardId: string): CategoryId | undefined {
  const code = cardId.split("-")[1];
  return code ? PREFIX_TO_CATEGORY[code] : undefined;
}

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

/** Construit un objet `Card` complet à partir d'une ligne compacte du catalogue. */
export function buildCardFromRow([
  id,
  nom,
  imageUrl,
  annee,
  catIdx,
  rarIdx,
  dispIdx,
  statIdx,
  origine,
  description,
]: CompactCardRow): Card {
  const categorie = featured.categories[catIdx];
  const rarete = featured.rarities[rarIdx];
  const disponible = featured.availabilities[dispIdx];
  const statut = featured.statuses[statIdx];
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
}

export const FEATURED_CARDS: readonly Card[] = featured.rows.map(buildCardFromRow);
export const FEATURED_CARDS_BY_ID: ReadonlyMap<string, Card> = new Map(FEATURED_CARDS.map((c) => [c.id, c]));

const SHOWCASE_IDS = ["N1-ESP-0038", "N2-SAN-0014", "N1-ECO-0013"] as const;
const TIMELINE_IDS = ["N1-ECO-0001", "N1-SCI-0032", "N1-ECO-0013", "N2-ESP-0005", "N3-ECO-0002", "N4-ESP-0004"] as const;

export const SHOWCASE_CARDS: readonly Card[] = SHOWCASE_IDS.map((id) => FEATURED_CARDS_BY_ID.get(id)).filter(
  (c): c is Card => c !== undefined,
);

export const TIMELINE_CARDS: readonly Card[] = TIMELINE_IDS.map((id) => FEATURED_CARDS_BY_ID.get(id)).filter(
  (c): c is Card => c !== undefined,
);

/** Cartes uniques phares (compatibilité affichage par jeu). */
export const CASINO_EXCLUSIVE_CARDS: Record<CasinoGameId, Card> = {
  slot: FEATURED_CARDS_BY_ID.get("N1-NUM-0004")!,
  blackjack: FEATURED_CARDS_BY_ID.get("N2-NUM-0001")!,
  roulette: FEATURED_CARDS_BY_ID.get("N1-SCI-0032")!,
};

export interface CasinoUniqueTier {
  card: Card;
  minBet: number;
}

/** Toutes les cartes uniques légendaires obtenables au casino selon la mise minimale en coins. */
export const CASINO_UNIQUE_TIERS: Record<CasinoGameId, readonly CasinoUniqueTier[]> = {
  slot: [
    { card: FEATURED_CARDS_BY_ID.get("N1-NUM-0004")!, minBet: 1 },
    { card: FEATURED_CARDS_BY_ID.get("N1-NUM-0027")!, minBet: 25 },
    { card: FEATURED_CARDS_BY_ID.get("N2-EUR-0037")!, minBet: 50 },
    { card: FEATURED_CARDS_BY_ID.get("N2-NUM-0036")!, minBet: 100 },
  ],
  blackjack: [
    { card: FEATURED_CARDS_BY_ID.get("N2-NUM-0001")!, minBet: 1 },
    { card: FEATURED_CARDS_BY_ID.get("N2-NUM-0011")!, minBet: 25 },
    { card: FEATURED_CARDS_BY_ID.get("N2-SCI-0023")!, minBet: 50 },
    { card: FEATURED_CARDS_BY_ID.get("N1-ECO-0013")!, minBet: 100 },
  ],
  roulette: [
    { card: FEATURED_CARDS_BY_ID.get("N1-SCI-0032")!, minBet: 1 },
    { card: FEATURED_CARDS_BY_ID.get("N1-SCI-0045")!, minBet: 25 },
    { card: FEATURED_CARDS_BY_ID.get("N2-ESP-0026")!, minBet: 50 },
    { card: FEATURED_CARDS_BY_ID.get("N2-SCI-0019")!, minBet: 100 },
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
