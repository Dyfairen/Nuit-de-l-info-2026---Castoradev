import { CARDS, CASINO_EXCLUSIVE_CARDS, getCard } from "../data/cards";
import { RARITIES, type RarityId } from "../data/rarities";
import type { Card, CasinoGameId } from "../data/types";

export interface CardWagerItem {
  cardId: string;
  count: number;
}

export interface DropProbabilityRow {
  label: string;
  rarity: RarityId | "exclusive";
  chancePercent: number;
  color: string;
}

/** Calcule la puissance totale d'une mise en cartes (basée sur leur rareté). */
export function computeStakePower(wager: CardWagerItem[]): number {
  return wager.reduce((sum, item) => {
    const card = getCard(item.cardId);
    return sum + (card ? card.valeurPointsDefausse * item.count : 0);
  }, 0);
}

export function countWagerCards(wager: CardWagerItem[]): number {
  return wager.reduce((sum, item) => sum + item.count, 0);
}

/**
 * Calcule la table de probabilités transparente en fonction du jeu et de la puissance de mise.
 * Une mise plus élevée augmente les chances de cartes Épiques, Légendaires, Futur et de la Carte Unique.
 */
export function getCasinoProbabilityTable(game: CasinoGameId, stakePower: number, bonusMultiplier = 1): DropProbabilityRow[] {
  const boost = Math.min(3, Math.max(0, stakePower / 45)) * bonusMultiplier;

  const exclusiveBase = game === "slot" ? 8 : game === "blackjack" ? 10 : 12;
  const exclusive = Math.min(40, Math.round((exclusiveBase + boost * 5) * 10) / 10);
  const futur = Math.min(18, Math.round((2 + boost * 3.2) * 10) / 10);
  const legendaire = Math.min(30, Math.round((10 + boost * 4.5) * 10) / 10);
  const epique = Math.min(40, Math.round((28 + boost * 2.5) * 10) / 10);
  const rare = Math.max(10, Math.round((100 - exclusive - futur - legendaire - epique) * 10) / 10);

  return [
    {
      label: `Unique : ${CASINO_EXCLUSIVE_CARDS[game].nom}`,
      rarity: "exclusive",
      chancePercent: exclusive,
      color: "#fbbf24",
    },
    {
      label: RARITIES.futur.label,
      rarity: "futur",
      chancePercent: futur,
      color: RARITIES.futur.couleur,
    },
    {
      label: RARITIES.legendaire.label,
      rarity: "legendaire",
      chancePercent: legendaire,
      color: RARITIES.legendaire.couleur,
    },
    {
      label: RARITIES.epique.label,
      rarity: "epique",
      chancePercent: epique,
      color: RARITIES.epique.couleur,
    },
    {
      label: RARITIES.rare.label,
      rarity: "rare",
      chancePercent: rare,
      color: RARITIES.rare.couleur,
    },
  ];
}

function pickRandomCardByRarity(rarity: RarityId, excludeExclusive = true): Card {
  const casinoPool = CARDS.filter(
    (c) => c.rarete === rarity && c.disponible === "casino" && (!excludeExclusive || !c.casinoExclusive),
  );
  if (casinoPool.length > 0) {
    return casinoPool[Math.floor(Math.random() * casinoPool.length)];
  }
  const pool = CARDS.filter((c) => c.rarete === rarity && (!excludeExclusive || !c.casinoExclusive));
  if (pool.length > 0) {
    return pool[Math.floor(Math.random() * pool.length)];
  }
  const fallback = CARDS.filter((c) => !c.casinoExclusive);
  return fallback[Math.floor(Math.random() * fallback.length)];
}

export interface CasinoRewardOutcome {
  rewardCards: Card[];
  unlockedExclusive: boolean;
}

/**
 * Tire les cartes récompenses lors d'une victoire.
 * `tierMultiplier` reflète l'ampleur du gain (ex. Jackpot x3, Blackjack naturel, Roulette numéro plein).
 */
export function rollCasinoRewards(
  game: CasinoGameId,
  stakePower: number,
  tierMultiplier = 1,
  guaranteeExclusiveBoost = 0
): CasinoRewardOutcome {
  const table = getCasinoProbabilityTable(game, stakePower, tierMultiplier);
  const exclusiveRow = table[0];
  const effectiveExclusiveChance = Math.min(75, exclusiveRow.chancePercent + guaranteeExclusiveBoost);

  const rollCount = tierMultiplier >= 3 ? 2 : 1;
  const rewardCards: Card[] = [];
  let unlockedExclusive = false;

  for (let i = 0; i < rollCount; i++) {
    const roll = Math.random() * 100;
    if (i === 0 && roll < effectiveExclusiveChance) {
      rewardCards.push(CASINO_EXCLUSIVE_CARDS[game]);
      unlockedExclusive = true;
      continue;
    }

    // Tirage pondéré parmi les raretés supérieures
    let cursor = 0;
    let picked: RarityId = "rare";
    const nonExclusiveRows = table.slice(1);
    const totalWeight = nonExclusiveRows.reduce((acc, r) => acc + r.chancePercent, 0);
    const rarityRoll = Math.random() * totalWeight;

    for (const row of nonExclusiveRows) {
      cursor += row.chancePercent;
      if (rarityRoll <= cursor && row.rarity !== "exclusive") {
        picked = row.rarity;
        break;
      }
    }

    rewardCards.push(pickRandomCardByRarity(picked, true));
  }

  return { rewardCards, unlockedExclusive };
}

/** Applique une mise gagnée, perdue ou nulle (push) sur un dictionnaire de collection. */
export function applyWagerOutcomeToCollection(
  collection: Record<string, number>,
  wager: CardWagerItem[],
  outcome: "win" | "lose" | "push",
  rewardCards: Card[] = []
): Record<string, number> {
  const next = { ...collection };

  if (outcome === "lose") {
    for (const item of wager) {
      const current = next[item.cardId] ?? 0;
      const remaining = Math.max(0, current - item.count);
      if (remaining > 0) next[item.cardId] = remaining;
      else delete next[item.cardId];
    }
    return next;
  }

  if (outcome === "win") {
    for (const card of rewardCards) {
      next[card.id] = (next[card.id] ?? 0) + 1;
    }
  }

  return next;
}

export function totalCardsInCollection(collection: Record<string, number>): number {
  return Object.values(collection).reduce((sum, count) => sum + count, 0);
}
