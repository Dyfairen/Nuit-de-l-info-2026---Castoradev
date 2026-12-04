// Logique pure du tirage gacha « à la Wikimaster » (probabilités, tirage, formatage du cooldown).

import { CARDS, getCard } from "../data/cards";
import { RARITIES, RARITY_IDS, type RarityId } from "../data/rarities";
import type { Card } from "../data/types";
import { addCard, getCopies, markPulled, type Profile } from "../store/profile";

export interface GachaPullOutcome {
  profile: Profile;
  card: Card;
  isNew: boolean;
  copiesAfter: number;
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

/** Tire une carte aléatoire dans le catalogue en respectant la table des probabilités (hors cartes exclusives Casino). */
export function drawGachaCard(random: () => number = Math.random): Card {
  const rarity = rollRarity(random);
  const pool = CARDS.filter((card) => card.rarete === rarity && card.disponible !== "casino" && !card.casinoExclusive);
  const fallback = CARDS.filter((card) => card.disponible !== "casino" && !card.casinoExclusive);
  const source = pool.length > 0 ? pool : fallback.length > 0 ? fallback : CARDS;
  const index = Math.min(source.length - 1, Math.floor(random() * source.length));
  return source[index];
}

/**
 * Exécute un tirage complet : vérifie/enregistre le cooldown, tire la carte et l'ajoute à la collection.
 * Lève une erreur si le joueur est encore en période de rechargement.
 */
export function executeFreeGachaPull(
  profile: Profile,
  now = Date.now(),
  random: () => number = Math.random
): GachaPullOutcome {
  const profileWithCooldown = markPulled(profile, now);
  const card = drawGachaCard(random);
  const { profile: updatedProfile, isNew } = addCard(profileWithCooldown, card.id, 1);

  return {
    profile: updatedProfile,
    card,
    isNew,
    copiesAfter: getCopies(updatedProfile, card.id),
  };
}

/** Formate une durée en millisecondes au format HH:MM:SS pour le compte à rebours. */
export function formatCooldown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds].map((n) => String(n).padStart(2, "0")).join(":");
}

const RARITY_TOTAL_COUNTS: Readonly<Record<RarityId, number>> = (() => {
  const counts: Record<RarityId, number> = {
    commune: 0,
    rare: 0,
    epique: 0,
    legendaire: 0,
    futur: 0,
  };
  for (const card of CARDS) {
    counts[card.rarete] += 1;
  }
  return counts;
})();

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
