// Logique pure du tirage gacha du Musée (probabilités, pack de 5 cartes, formatage du rechargement).

import { CARDS, getCard, RARITY_TOTAL_COUNTS } from "../data/cards";
import { RARITIES, RARITY_IDS, type RarityId } from "../data/rarities";
import type { Card } from "../data/types";
import {
  addCards,
  GACHA_CARDS_PER_PULL,
  markPulled,
  type Profile,
} from "../store/profile";

export interface GachaPulledCardEntry {
  card: Card;
  isNew: boolean;
  copiesBefore: number;
  copiesAfter: number;
}

export interface GachaPullOutcome {
  profile: Profile;
  cards: GachaPulledCardEntry[];
  newCount: number;
  duplicateCount: number;
}

/** Tire une rareté selon les probabilités officielles définies dans RARITIES. */
export function rollRarity(random: () => number = Math.random): RarityId {
  const totalWeight = RARITY_IDS.reduce((sum, id) => sum + RARITIES[id].tauxGacha, 0);
  const target = random() * totalWeight;

  let cumulative = 0;
  for (const id of RARITY_IDS) {
    cumulative += RARITIES[id].tauxGacha;
    if (target < cumulative) {
      return id;
    }
  }

  return RARITY_IDS[RARITY_IDS.length - 1];
}

let indexedCardsLength = -1;
let poolByRarity = new Map<RarityId, Card[]>();
let nonCasinoFallbackPool: Card[] = [];

function ensureGachaIndex(): void {
  if (indexedCardsLength === CARDS.length && nonCasinoFallbackPool.length > 0) return;

  const nextByRarity = new Map<RarityId, Card[]>(RARITY_IDS.map((id) => [id, []]));
  const nextFallback: Card[] = [];

  for (const card of CARDS) {
    if (card.disponible === "casino" || card.casinoExclusive) continue;
    nextFallback.push(card);
    nextByRarity.get(card.rarete)?.push(card);
  }

  poolByRarity = nextByRarity;
  nonCasinoFallbackPool = nextFallback;
  indexedCardsLength = CARDS.length;
}

/** Tire une carte aléatoire dans le catalogue en respectant la table des probabilités (hors cartes exclusives Casino). */
export function drawGachaCard(random: () => number = Math.random): Card {
  ensureGachaIndex();
  const rarity = rollRarity(random);
  const pool = poolByRarity.get(rarity);
  const source =
    pool && pool.length > 0
      ? pool
      : nonCasinoFallbackPool.length > 0
        ? nonCasinoFallbackPool
        : CARDS;
  const index = Math.min(source.length - 1, Math.floor(random() * source.length));
  return source[index];
}

/**
 * Exécute un tirage complet d'un pack de 5 cartes :
 * vérifie/décrémente le stock de tirages, tire 5 cartes et met à jour la collection.
 */
export function executeFreeGachaPull(
  profile: Profile,
  now = Date.now(),
  random: () => number = Math.random,
): GachaPullOutcome {
  const profileWithPull = markPulled(profile, now);
  const drawnCards = Array.from({ length: GACHA_CARDS_PER_PULL }, () => drawGachaCard(random));
  const { profile: updatedProfile, entries } = addCards(
    profileWithPull,
    drawnCards.map((c) => c.id),
  );

  const cards: GachaPulledCardEntry[] = entries.map((entry, idx) => ({
    card: drawnCards[idx],
    isNew: entry.isNew,
    copiesBefore: entry.copiesBefore,
    copiesAfter: entry.copiesAfter,
  }));

  const newCount = cards.filter((c) => c.isNew).length;
  const duplicateCount = cards.length - newCount;

  return {
    profile: updatedProfile,
    cards,
    newCount,
    duplicateCount,
  };
}

/** Formate une durée en millisecondes au format MM:SS (ou HH:MM:SS si >= 1 h). */
export function formatCooldown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return [hours, minutes, seconds].map((n) => String(n).padStart(2, "0")).join(":");
  }
  return [minutes, seconds].map((n) => String(n).padStart(2, "0")).join(":");
}

/** Retourne le nombre de cartes découvertes et totales par rareté. */
export function getRarityDiscoveryProgress(profile: Profile) {
  const ownedByRarity: Record<RarityId, number> = {
    commune: 0,
    rare: 0,
    epique: 0,
    legendaire: 0,
    futur: 0,
  };

  for (const [cardId, count] of Object.entries(profile.collection)) {
    if (count <= 0) continue;
    const card = getCard(cardId);
    if (card) ownedByRarity[card.rarete] += 1;
  }

  return RARITY_IDS.map((rarityId) => ({
    rarityId,
    rarity: RARITIES[rarityId],
    ownedCount: ownedByRarity[rarityId],
    totalCount: RARITY_TOTAL_COUNTS[rarityId],
  }));
}
