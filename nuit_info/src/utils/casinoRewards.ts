import { CARDS, CASINO_UNIQUE_TIERS, getCard, type CasinoUniqueTier } from "../data/cards";
import { RARITIES, type RarityId } from "../data/rarities";
import type { Card, CasinoGameId } from "../data/types";

export interface CardWagerItem {
  cardId: string;
  count: number;
}

export interface DropProbabilityRow {
  label: string;
  rarity: RarityId;
  baseGachaPercent: number;
  chancePercent: number;
  multiplier: number;
  color: string;
}

export const MAX_CASINO_MULTIPLIER = 25;

/**
 * Calcule le coefficient multiplicateur appliqué aux probabilités de base du Gacha
 * selon le montant de coins misé (10 coins = x1, 50 coins = x5, 100 coins = x10, etc.).
 */
export function getCasinoBetMultiplier(betCoins: number, bonusMultiplier = 1): number {
  const betCoeff = Math.max(1, betCoins / 10);
  const combined = betCoeff * Math.max(1, bonusMultiplier);
  return Math.round(Math.min(MAX_CASINO_MULTIPLIER, combined) * 10) / 10;
}

/** Retourne les paliers de cartes uniques légendaires débloqués pour une mise donnée. */
export function getUnlockedUniqueTiers(game: CasinoGameId, betCoins: number): CasinoUniqueTier[] {
  return CASINO_UNIQUE_TIERS[game].filter((tier) => betCoins >= tier.minBet);
}

/** Calcule la puissance totale d'une mise en cartes (basée sur leur valeur en coins). */
export function computeStakePower(wager: CardWagerItem[]): number {
  return wager.reduce((sum, item) => {
    const card = getCard(item.cardId);
    return sum + (card ? card.valeurCoinsDefausse * item.count : 0);
  }, 0);
}

export function countWagerCards(wager: CardWagerItem[]): number {
  return wager.reduce((sum, item) => sum + item.count, 0);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Calcule la table des probabilités du casino à partir des taux officiels du Gacha (`RARITIES[id].tauxGacha`)
 * et du coefficient multiplicateur lié à la mise en coins (ex. 100 coins => coeff x10 sur Légendaire/Épique).
 */
export function getCasinoProbabilityTable(
  _game: CasinoGameId,
  betCoins: number,
  bonusMultiplier = 1,
): DropProbabilityRow[] {
  const coeff = getCasinoBetMultiplier(betCoins, bonusMultiplier);

  const baseLegendaire = RARITIES.legendaire.tauxGacha * 100; // 1 %
  const baseEpique = RARITIES.epique.tauxGacha * 100; // 4 %
  const baseRare = RARITIES.rare.tauxGacha * 100; // 10 %
  const baseCommune = RARITIES.commune.tauxGacha * 100; // 25 %
  const baseFutur = RARITIES.futur.tauxGacha * 100; // 60 %

  // Les raretés élevées sont multipliées par le coeff (ex: x10 à 100 coins -> Légendaire 10 %, Épique 40 %)
  const legendaire = round1(Math.min(40, baseLegendaire * coeff));
  const remainingAfterLeg = Math.max(0, 100 - legendaire);
  const epique = round1(Math.min(remainingAfterLeg, Math.min(45, baseEpique * coeff)));
  const remainingAfterEpic = Math.max(0, remainingAfterLeg - epique);
  const rare = round1(Math.min(remainingAfterEpic, baseRare * (1 + (coeff - 1) * 0.25)));

  const remainingLow = Math.max(0, round1(remainingAfterEpic - rare));
  const lowTotalBase = baseCommune + baseFutur;
  const commune = round1((remainingLow * baseCommune) / lowTotalBase);
  const futur = Math.max(0, round1(remainingLow - commune));

  return [
    {
      label: RARITIES.legendaire.label,
      rarity: "legendaire",
      baseGachaPercent: baseLegendaire,
      chancePercent: legendaire,
      multiplier: round1(legendaire / baseLegendaire),
      color: RARITIES.legendaire.couleur,
    },
    {
      label: RARITIES.epique.label,
      rarity: "epique",
      baseGachaPercent: baseEpique,
      chancePercent: epique,
      multiplier: round1(epique / baseEpique),
      color: RARITIES.epique.couleur,
    },
    {
      label: RARITIES.rare.label,
      rarity: "rare",
      baseGachaPercent: baseRare,
      chancePercent: rare,
      multiplier: round1(rare / baseRare),
      color: RARITIES.rare.couleur,
    },
    {
      label: RARITIES.commune.label,
      rarity: "commune",
      baseGachaPercent: baseCommune,
      chancePercent: commune,
      multiplier: round1(commune / baseCommune),
      color: RARITIES.commune.couleur,
    },
    {
      label: RARITIES.futur.label,
      rarity: "futur",
      baseGachaPercent: baseFutur,
      chancePercent: futur,
      multiplier: round1(futur / baseFutur),
      color: RARITIES.futur.couleur,
    },
  ];
}

function pickUniqueLegendaryForBet(game: CasinoGameId, betCoins: number): Card | null {
  const unlocked = getUnlockedUniqueTiers(game, betCoins);
  if (unlocked.length === 0) return null;

  // Pondère davantage les paliers les plus élevés débloqués par la mise
  const weights = unlocked.map((_, idx) => 1 + idx * 1.5);
  const total = weights.reduce((sum, w) => sum + w, 0);
  let r = Math.random() * total;
  for (let i = 0; i < unlocked.length; i++) {
    r -= weights[i];
    if (r <= 0) return unlocked[i].card;
  }
  return unlocked[unlocked.length - 1].card;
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
 * Tire les cartes récompenses lors d'une victoire selon les probabilités du Gacha amplifiées par la mise.
 * Lorsqu'une carte Légendaire est tirée, les cartes uniques exclusives débloquées par la mise ont une forte priorité.
 */
export function rollCasinoRewards(
  game: CasinoGameId,
  betCoins: number,
  tierMultiplier = 1,
  guaranteeExclusiveBoost = 0,
): CasinoRewardOutcome {
  const table = getCasinoProbabilityTable(game, betCoins, tierMultiplier);
  const rollCount = tierMultiplier >= 3 ? 2 : 1;
  const rewardCards: Card[] = [];
  let unlockedExclusive = false;
  const unlockedUnique = getUnlockedUniqueTiers(game, betCoins);

  for (let i = 0; i < rollCount; i++) {
    // Bonus exceptionnel (Mega Jackpot, Blackjack naturel, Numéro plein) pouvant promouvoir directement en Unique Légendaire
    if (i === 0 && guaranteeExclusiveBoost > 0 && unlockedUnique.length > 0) {
      if (Math.random() * 100 < guaranteeExclusiveBoost) {
        const uniqueCard = pickUniqueLegendaryForBet(game, betCoins);
        if (uniqueCard) {
          rewardCards.push(uniqueCard);
          unlockedExclusive = true;
          continue;
        }
      }
    }

    // Tirage selon les poids basés sur le Gacha + multiplicateur de mise
    const totalWeight = table.reduce((acc, row) => acc + row.chancePercent, 0);
    const roll = Math.random() * totalWeight;
    let cursor = 0;
    let picked: RarityId = "futur";

    for (const row of table) {
      cursor += row.chancePercent;
      if (roll <= cursor) {
        picked = row.rarity;
        break;
      }
    }

    if (picked === "legendaire" && unlockedUnique.length > 0) {
      const uniqueChance = betCoins >= 50 ? 0.75 : 0.6;
      if (Math.random() < uniqueChance) {
        const uniqueCard = pickUniqueLegendaryForBet(game, betCoins);
        if (uniqueCard) {
          rewardCards.push(uniqueCard);
          unlockedExclusive = true;
          continue;
        }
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
  rewardCards: Card[] = [],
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
