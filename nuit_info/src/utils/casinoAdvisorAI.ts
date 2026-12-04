import { CARDS, CASINO_UNIQUE_TIERS } from "../data/cards";
import { RARITIES, type RarityId } from "../data/rarities";
import type { Card } from "../data/types";
import {
  computeStakePower,
  getCasinoBetMultiplier,
  getUnlockedUniqueTiers,
  totalCardsInCollection,
  type CardWagerItem,
} from "./casinoRewards";

export interface CardRecommendation {
  card: Card;
  owned: number;
  surplus: number;
  suggestedCopies: number;
  score: number;
  badge: string;
  reason: string;
}

export interface BlackjackWagerAdvice {
  recommendations: CardRecommendation[];
  recommendedCardIds: ReadonlySet<string>;
  recommendedWager: CardWagerItem[];
  recommendedPower: number;
  targetPower: number;
  unlockedTiersCount: number;
  totalTiersCount: number;
  coeff: number;
  strategyLabel: string;
  explanation: string;
  preservesAllUniques: boolean;
}

const RARITY_SACRIFICE_PRIORITY: Record<RarityId, number> = {
  futur: 24,
  commune: 20,
  rare: 12,
  epique: 2,
  legendaire: -18,
};

function computeCardScore(card: Card, owned: number, preferredMinPower: number): {
  score: number;
  badge: string;
  reason: string;
} {
  const surplus = Math.max(0, owned - 1);
  let score = 0;

  if (surplus > 0) {
    score += 70 + Math.min(20, surplus * 4);
  } else {
    score -= 45;
  }

  if (card.casinoExclusive) {
    score -= surplus > 0 ? 25 : 130;
  }

  score += RARITY_SACRIFICE_PRIORITY[card.rarete];

  // Bonus d'adéquation entre la valeur en ★ de la carte et le palier visé
  if (preferredMinPower >= 50 && card.valeurCoinsDefausse >= 15) {
    score += 10;
  } else if (preferredMinPower <= 25 && card.valeurCoinsDefausse <= 15) {
    score += 8;
  }

  let badge = "IA · Recommandée";
  let reason = "";

  if (surplus > 0) {
    badge = `Doublon ×${owned}`;
    reason = `${surplus} doublon${surplus > 1 ? "s" : ""} disponible${surplus > 1 ? "s" : ""} (${card.valeurCoinsDefausse} ★/u) : aucun risque de perdre la carte de l'album.`;
  } else if (card.casinoExclusive) {
    badge = "À préserver";
    reason = "Carte unique exclusive du casino : fortement déconseillée en mise.";
  } else {
    badge = `Faible coût · ${RARITIES[card.rarete].label}`;
    reason = `Exemplaire unique de rareté ${RARITIES[card.rarete].label} (${card.valeurCoinsDefausse} ★) : perte limitée si la main échoue.`;
  }

  return { score, badge, reason };
}

/**
 * IA algorithmique de recommandation de mise pour le Blackjack :
 * 1. Protège les exemplaires uniques (score positif maximal sur les doublons et cartes non exclusives).
 * 2. Calcule le meilleur palier de cartes uniques légendaires atteignable sans sacrifier la collection.
 * 3. Conserve si possible au moins 1 carte libre en réserve pour autoriser l'action « Doubler ».
 */
export function computeBlackjackWagerAdvice(collection: Record<string, number>): BlackjackWagerAdvice {
  const totalOwned = totalCardsInCollection(collection);
  const tiers = CASINO_UNIQUE_TIERS.blackjack;

  if (totalOwned === 0) {
    return {
      recommendations: [],
      recommendedCardIds: new Set(),
      recommendedWager: [],
      recommendedPower: 0,
      targetPower: 0,
      unlockedTiersCount: 0,
      totalTiersCount: tiers.length,
      coeff: 1,
      strategyLabel: "Deck vide",
      explanation: "Réclamez le pack de secours gratuit pour obtenir des cartes à miser.",
      preservesAllUniques: true,
    };
  }

  const ownedCards = CARDS.filter((card) => (collection[card.id] ?? 0) > 0);

  // Puissance disponible uniquement avec les doublons (sans toucher au dernier exemplaire)
  const safeDuplicatePower = ownedCards.reduce((sum, card) => {
    const surplus = Math.max(0, (collection[card.id] ?? 0) - 1);
    return sum + surplus * card.valeurCoinsDefausse;
  }, 0);

  const safeDuplicateCount = ownedCards.reduce(
    (sum, card) => sum + Math.max(0, (collection[card.id] ?? 0) - 1),
    0,
  );

  // Nombre maximal de cartes à miser pour conserver 1 carte libre (nécessaire pour Doubler)
  const maxWagerCards = totalOwned >= 2 ? totalOwned - 1 : 1;

  let targetPower = 1;
  let strategyLabel = "Protection maximale · Doublons";

  if (safeDuplicatePower >= 100 && safeDuplicateCount >= 1) {
    targetPower = 100;
    strategyLabel = "Palier maximal 100 ★ · 100 % doublons";
  } else if (safeDuplicatePower >= 50) {
    targetPower = 50;
    strategyLabel = "Palier 50 ★ · 100 % doublons";
  } else if (safeDuplicatePower >= 25) {
    targetPower = 25;
    strategyLabel = "Palier 25 ★ · 100 % doublons";
  } else if (safeDuplicatePower >= 1) {
    targetPower = safeDuplicatePower;
    strategyLabel = "Mise sûre · 100 % doublons";
  } else {
    targetPower = 1;
    strategyLabel = "Mode Prudence · Aucun doublon";
  }

  const scored = ownedCards
    .map((card) => {
      const owned = collection[card.id] ?? 0;
      const surplus = Math.max(0, owned - 1);
      const { score, badge, reason } = computeCardScore(card, owned, targetPower);
      return { card, owned, surplus, score, badge, reason };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.card.valeurCoinsDefausse - b.card.valeurCoinsDefausse;
    });

  const recommendedWager: CardWagerItem[] = [];
  const recommendations: CardRecommendation[] = [];
  let accumulatedPower = 0;
  let accumulatedCards = 0;

  // Passe 1 : sélectionner prioritairement les doublons jusqu'à atteindre targetPower (sans dépasser maxWagerCards)
  if (safeDuplicateCount > 0) {
    for (const item of scored) {
      if (item.surplus <= 0) continue;
      if (accumulatedCards >= maxWagerCards) break;

      const remainingCardSlots = maxWagerCards - accumulatedCards;
      const canUse = Math.min(item.surplus, remainingCardSlots);
      let used = 0;

      for (let i = 0; i < canUse; i++) {
        if (accumulatedPower >= targetPower && accumulatedCards > 0) break;
        used += 1;
        accumulatedPower += item.card.valeurCoinsDefausse;
        accumulatedCards += 1;
      }

      if (used > 0) {
        recommendedWager.push({ cardId: item.card.id, count: used });
      }

      recommendations.push({
        card: item.card,
        owned: item.owned,
        surplus: item.surplus,
        suggestedCopies: used > 0 ? used : Math.min(item.surplus, 1),
        score: item.score,
        badge: used > 0 ? `${item.badge} · Conseillé ×${used}` : item.badge,
        reason: item.reason,
      });
    }
  } else {
    // Aucun doublon : recommander uniquement les 1 à 3 cartes les moins risquées (non exclusives, faible rareté)
    const fallbackCandidates = scored.filter((item) => !item.card.casinoExclusive);
    const pool = fallbackCandidates.length > 0 ? fallbackCandidates : scored;
    const best = pool[0];
    if (best) {
      recommendedWager.push({ cardId: best.card.id, count: 1 });
      accumulatedPower = best.card.valeurCoinsDefausse;
      accumulatedCards = 1;
    }

    for (const item of pool.slice(0, 4)) {
      recommendations.push({
        card: item.card,
        owned: item.owned,
        surplus: item.surplus,
        suggestedCopies: item.card.id === best?.card.id ? 1 : 0,
        score: item.score,
        badge: item.card.id === best?.card.id ? "Meilleur compromis · ×1" : item.badge,
        reason: item.reason,
      });
    }
  }

  const recommendedPower = computeStakePower(recommendedWager);
  const unlockedTiersCount = getUnlockedUniqueTiers("blackjack", recommendedPower).length;
  const coeff = getCasinoBetMultiplier(recommendedPower, 1);
  const preservesAllUniques = safeDuplicateCount > 0;
  const spareAfterBet = totalOwned - accumulatedCards;

  const explanation = preservesAllUniques
    ? `L'IA privilégie vos doublons (${recommendedPower} ★ visés → ${unlockedTiersCount}/${tiers.length} palier${unlockedTiersCount > 1 ? "s" : ""} unique${unlockedTiersCount > 1 ? "s" : ""}, coeff ×${coeff}) sans sacrifier aucune carte unique${spareAfterBet >= 1 ? ", tout en gardant de la réserve pour Doubler" : ""}.`
    : `Aucun doublon détecté : l'IA sélectionne votre carte la moins rare (${recommendedPower} ★) pour limiter le risque sur votre collection${spareAfterBet >= 1 ? " et garde une carte libre pour Doubler" : ""}.`;

  return {
    recommendations,
    recommendedCardIds: new Set(recommendations.map((r) => r.card.id)),
    recommendedWager,
    recommendedPower,
    targetPower,
    unlockedTiersCount,
    totalTiersCount: tiers.length,
    coeff,
    strategyLabel,
    explanation,
    preservesAllUniques,
  };
}

export interface BlackjackPlayingCard {
  rank: "A" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "J" | "Q" | "K";
}

export interface BlackjackMoveAdvice {
  action: "hit" | "stand" | "double";
  label: string;
  bustProbabilityPercent: number;
  reason: string;
}

function cardNumericValue(card: BlackjackPlayingCard): number {
  if (card.rank === "A") return 11;
  if (card.rank === "K" || card.rank === "Q" || card.rank === "J") return 10;
  return Number(card.rank);
}

function evaluateHandTotal(hand: readonly BlackjackPlayingCard[]): { total: number; isSoft: boolean } {
  let sum = 0;
  let aces = 0;
  for (const c of hand) {
    if (c.rank === "A") {
      aces += 1;
      sum += 11;
    } else {
      sum += cardNumericValue(c);
    }
  }
  while (sum > 21 && aces > 0) {
    sum -= 10;
    aces -= 1;
  }
  return { total: sum, isSoft: aces > 0 };
}

/**
 * Conseil tactique IA en cours de manche : calcule la probabilité exacte de dépasser 21
 * sur le sabot restant (`shoe`) et croise avec la stratégie optimale face à la carte visible du croupier.
 */
export function computeBlackjackMoveAdvice(
  playerHand: readonly BlackjackPlayingCard[],
  dealerUpcard: BlackjackPlayingCard | undefined,
  shoe: readonly BlackjackPlayingCard[],
  canDouble: boolean,
): BlackjackMoveAdvice | null {
  if (playerHand.length === 0 || !dealerUpcard) return null;

  const { total, isSoft } = evaluateHandTotal(playerHand);
  const dealerVal = cardNumericValue(dealerUpcard);

  // Probabilité exacte de bust sur le sabot restant si le joueur tire une carte
  let bustCards = 0;
  for (const c of shoe) {
    const next = evaluateHandTotal([...playerHand, c]);
    if (next.total > 21) bustCards += 1;
  }
  const bustProbabilityPercent = shoe.length > 0 ? Math.round((bustCards / shoe.length) * 100) : 0;

  if (canDouble && ((total === 11) || (total === 10 && dealerVal <= 9) || (total === 9 && dealerVal >= 3 && dealerVal <= 6))) {
    return {
      action: "double",
      label: "Doubler (Double)",
      bustProbabilityPercent,
      reason: `Main forte (${total}) face à un ${dealerUpcard.rank} du croupier : doubler maximise la récompense (risque de bust : ${bustProbabilityPercent} %).`,
    };
  }

  if (isSoft) {
    if (total >= 19 || (total === 18 && dealerVal <= 8)) {
      return {
        action: "stand",
        label: "Rester (Stand)",
        bustProbabilityPercent,
        reason: `Main souple solide (${total}) avec un As comptant pour 11 : rester est mathématiquement favorable.`,
      };
    }
    return {
      action: "hit",
      label: "Tirer (Hit)",
      bustProbabilityPercent,
      reason: `Main souple (${total}) : vous ne pouvez pas dépasser 21 sur ce tirage (bust : ${bustProbabilityPercent} %).`,
    };
  }

  if (total >= 17) {
    return {
      action: "stand",
      label: "Rester (Stand)",
      bustProbabilityPercent,
      reason: `À ${total}, le risque de dépasser 21 est élevé (${bustProbabilityPercent} % sur les ${shoe.length} cartes restantes).`,
    };
  }

  if (total >= 13 && dealerVal <= 6) {
    return {
      action: "stand",
      label: "Rester (Stand)",
      bustProbabilityPercent,
      reason: `Le croupier montre ${dealerUpcard.rank} (main fragile) et votre risque de bust est de ${bustProbabilityPercent} %.`,
    };
  }

  if (total === 12 && dealerVal >= 4 && dealerVal <= 6) {
    return {
      action: "stand",
      label: "Rester (Stand)",
      bustProbabilityPercent,
      reason: `Face à ${dealerUpcard.rank}, mieux vaut laisser le croupier risquer le dépassement (bust joueur : ${bustProbabilityPercent} %).`,
    };
  }

  return {
    action: "hit",
    label: "Tirer (Hit)",
    bustProbabilityPercent,
    reason: `Score de ${total} insuffisant face à ${dealerUpcard.rank} : probabilité de dépasser 21 de ${bustProbabilityPercent} % seulement.`,
  };
}
