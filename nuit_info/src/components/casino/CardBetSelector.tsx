import { useMemo, useState } from "react";
import { CARDS, CASINO_UNIQUE_TIERS, getCard } from "../../data/cards";
import { RARITIES } from "../../data/rarities";
import type { Card, CasinoGameId } from "../../data/types";
import { formatCoins } from "../../store/profile";
import { computeBlackjackWagerAdvice, type CardRecommendation } from "../../utils/casinoAdvisorAI";
import { casinoAudio } from "../../utils/casinoAudio";
import {
  computeStakePower,
  countWagerCards,
  getCasinoBetMultiplier,
  getCasinoProbabilityTable,
  type CardWagerItem,
} from "../../utils/casinoRewards";
import { CardSvgIllustration, CollectibleCard } from "./CardArtwork";

interface CardBetSelectorProps {
  game: CasinoGameId;
  collection: Record<string, number>;
  wager: CardWagerItem[];
  onChangeWager: (next: CardWagerItem[]) => void;
  disabled?: boolean;
  onRequestRescuePack?: () => void;
  bonusMultiplier?: number;
}

export function CardBetSelector({
  game,
  collection,
  wager,
  onChangeWager,
  disabled = false,
  onRequestRescuePack,
  bonusMultiplier = 1,
}: CardBetSelectorProps) {
  const [showOdds, setShowOdds] = useState(false);
  const [aiRecommendedOnly, setAiRecommendedOnly] = useState(game === "blackjack");

  const ownedCards = useMemo(
    () =>
      CARDS.filter((c) => (collection[c.id] ?? 0) > 0).sort(
        (a, b) => RARITIES[b.rarete].ordre - RARITIES[a.rarete].ordre,
      ),
    [collection],
  );

  const aiAdvice = useMemo(
    () => (game === "blackjack" ? computeBlackjackWagerAdvice(collection) : null),
    [game, collection],
  );

  const recommendationById = useMemo(() => {
    const map = new Map<string, CardRecommendation>();
    if (!aiAdvice) return map;
    for (const rec of aiAdvice.recommendations) {
      map.set(rec.card.id, rec);
    }
    return map;
  }, [aiAdvice]);

  const displayedCards = useMemo(() => {
    if (!aiAdvice || !aiRecommendedOnly) return ownedCards;
    const activeWagerIds = new Set(wager.filter((w) => w.count > 0).map((w) => w.cardId));
    const recommendedOrder = new Map(aiAdvice.recommendations.map((rec, idx) => [rec.card.id, idx]));

    return ownedCards
      .filter((c) => aiAdvice.recommendedCardIds.has(c.id) || activeWagerIds.has(c.id))
      .sort((a, b) => {
        const idxA = recommendedOrder.get(a.id) ?? Number.MAX_SAFE_INTEGER;
        const idxB = recommendedOrder.get(b.id) ?? Number.MAX_SAFE_INTEGER;
        return idxA - idxB;
      });
  }, [aiAdvice, aiRecommendedOnly, ownedCards, wager]);

  const getSelectedCount = (cardId: string) => wager.find((w) => w.cardId === cardId)?.count ?? 0;

  const adjustCard = (card: Card, delta: number) => {
    if (disabled) return;
    const owned = collection[card.id] ?? 0;
    const current = getSelectedCount(card.id);
    const nextCount = Math.max(0, Math.min(owned, current + delta));
    if (nextCount === current) return;

    casinoAudio.playBet();
    const filtered = wager.filter((w) => w.cardId !== card.id);
    if (nextCount > 0) filtered.push({ cardId: card.id, count: nextCount });
    onChangeWager(filtered);
  };

  const applyAiWager = () => {
    if (disabled || !aiAdvice || aiAdvice.recommendedWager.length === 0) return;
    casinoAudio.playBet();
    onChangeWager(aiAdvice.recommendedWager.map((item) => ({ ...item })));
  };

  const stakePower = computeStakePower(wager);
  const totalSelected = countWagerCards(wager);
  const probTable = getCasinoProbabilityTable(game, stakePower, bonusMultiplier);
  const coeff = getCasinoBetMultiplier(stakePower, bonusMultiplier);
  const uniqueTiers = CASINO_UNIQUE_TIERS[game];

  return (
    <div className="tw:rounded-xl tw:border tw:border-amber-500/30 tw:bg-black/35 tw:p-3.5">
      <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2">
        <div>
          <h3 className="tw:text-sm tw:font-bold tw:text-amber-200">
            1. Sélectionner votre mise en cartes
          </h3>
          <p className="tw:text-xs tw:text-slate-300">
            Misez 1 ou plusieurs cartes : 100 ★ de puissance = coeff ×10 sur les raretés Gacha et débloque toutes les cartes uniques légendaires.
          </p>
        </div>

        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
          <span className="tw:rounded-full tw:border tw:border-purple-400/50 tw:bg-purple-500/15 tw:px-3 tw:py-1 tw:text-xs tw:font-extrabold tw:text-purple-200 tw:tabular-nums">
            Coeff Gacha : ×{coeff}
          </span>
          <span className="tw:rounded-full tw:border tw:border-amber-400/40 tw:bg-amber-500/15 tw:px-3 tw:py-1 tw:text-xs tw:font-bold tw:text-amber-200 tw:tabular-nums">
            Mise : {totalSelected} carte(s) · {stakePower} ★
          </span>
          {totalSelected > 0 && !disabled && (
            <button
              type="button"
              onClick={() => onChangeWager([])}
              className="btn btn-ghost tw:min-h-8 tw:px-2.5 tw:py-1 tw:text-xs"
            >
              Vider
            </button>
          )}
        </div>
      </div>

      {/* Barre IA : Toggle « Cartes recommandées uniquement » (style identique à Collection) + suggestion automatique */}
      {aiAdvice && ownedCards.length > 0 && (
        <div className="tw:mt-3 tw:rounded-xl tw:border tw:border-emerald-400/35 tw:bg-emerald-950/35 tw:p-3">
          <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2.5">
            <button
              type="button"
              role="switch"
              aria-checked={aiRecommendedOnly}
              onClick={() => setAiRecommendedOnly((prev) => !prev)}
              className={`tw:inline-flex tw:cursor-pointer tw:items-center tw:gap-2.5 tw:rounded-lg tw:border tw:px-3 tw:py-1.5 tw:text-xs tw:font-semibold tw:transition-colors ${
                aiRecommendedOnly
                  ? "tw:border-emerald-400 tw:bg-emerald-500/20 tw:text-white"
                  : "tw:border-white/15 tw:bg-black/40 tw:text-slate-300 hover:tw:text-white"
              }`}
            >
              <span
                aria-hidden="true"
                className={`tw:relative tw:inline-flex tw:h-5 tw:w-9 tw:shrink-0 tw:items-center tw:rounded-full tw:transition-colors ${
                  aiRecommendedOnly
                    ? "tw:bg-[var(--color-museum-emerald)]"
                    : "tw:bg-[var(--color-museum-elevated)]"
                }`}
              >
                <span
                  className={`tw:inline-block tw:h-3.5 tw:w-3.5 tw:rounded-full tw:bg-white tw:shadow tw:transition-transform ${
                    aiRecommendedOnly ? "tw:translate-x-4.5" : "tw:translate-x-1"
                  }`}
                />
              </span>
              <span>Cartes recommandées uniquement (IA)</span>
              <span className="tw:rounded-full tw:bg-black/35 tw:px-2 tw:py-0.5 tw:text-[11px] tw:tabular-nums">
                {aiAdvice.recommendations.length}
              </span>
            </button>

            <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
              <span className="tw:rounded-full tw:border tw:border-emerald-400/40 tw:bg-emerald-500/15 tw:px-2.5 tw:py-1 tw:text-[11px] tw:font-bold tw:text-emerald-200">
                🤖 {aiAdvice.strategyLabel}
              </span>
              {aiAdvice.recommendedWager.length > 0 && !disabled && (
                <button
                  type="button"
                  onClick={applyAiWager}
                  className="btn tw:min-h-8 tw:border tw:border-emerald-300/70 tw:bg-emerald-500 tw:px-3 tw:py-1 tw:text-xs tw:font-extrabold tw:text-slate-950 hover:tw:bg-emerald-400"
                >
                  ✨ Miser la sélection IA ({aiAdvice.recommendedPower} ★)
                </button>
              )}
            </div>
          </div>
          <p className="tw:mt-2 tw:text-[11px] tw:leading-relaxed tw:text-emerald-100/90">
            {aiAdvice.explanation}
          </p>
        </div>
      )}

      {ownedCards.length === 0 ? (
        <div className="tw:mt-3 tw:rounded-lg tw:border tw:border-dashed tw:border-amber-400/40 tw:bg-amber-500/10 tw:p-4 tw:text-center">
          <p className="tw:text-sm tw:font-semibold tw:text-amber-100">
            Votre deck ne contient plus aucune carte à miser.
          </p>
          {onRequestRescuePack && (
            <button
              type="button"
              onClick={onRequestRescuePack}
              className="btn btn-primary tw:mt-2.5 tw:text-xs"
            >
              Réclamer un pack de secours gratuit (6 cartes)
            </button>
          )}
        </div>
      ) : (
        <div className="tw:mt-3 tw:grid tw:max-h-44 tw:grid-cols-2 tw:gap-2 tw:overflow-y-auto tw:pr-1 sm:tw:grid-cols-3 lg:tw:grid-cols-4">
          {displayedCards.map((card) => {
            const owned = collection[card.id] ?? 0;
            const selected = getSelectedCount(card.id);
            const rec = recommendationById.get(card.id);
            return (
              <div key={card.id} className="tw:relative" title={rec?.reason}>
                <CollectibleCard
                  card={card}
                  copies={owned}
                  selectedCount={selected}
                  compact
                  disabled={disabled}
                  badgeLabel={rec?.badge}
                  onClick={() => adjustCard(card, selected < owned ? 1 : -owned)}
                />
                {selected > 0 && !disabled && (
                  <button
                    type="button"
                    aria-label={`Retirer une copie de ${card.nom}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      adjustCard(card, -1);
                    }}
                    className="tw:absolute tw:-right-1.5 tw:-top-1.5 tw:flex tw:h-6 tw:w-6 tw:items-center tw:justify-center tw:rounded-full tw:border tw:border-amber-300 tw:bg-slate-950 tw:text-xs tw:font-black tw:text-amber-200 hover:tw:bg-red-900"
                  >
                    −
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Paliers de cartes uniques légendaires */}
      <div className="tw:mt-3 tw:border-t tw:border-white/10 tw:pt-2.5">
        <p className="tw:text-[11px] tw:font-bold tw:uppercase tw:tracking-wider tw:text-amber-300">
          Cartes Uniques Légendaires accessibles ({uniqueTiers.filter((t) => stakePower >= t.minBet).length}/{uniqueTiers.length})
        </p>
        <div className="tw:mt-1.5 tw:grid tw:grid-cols-1 tw:gap-1.5 sm:tw:grid-cols-2">
          {uniqueTiers.map((tier) => {
            const unlocked = stakePower >= tier.minBet;
            return (
              <div
                key={tier.card.id}
                className={`tw:flex tw:items-center tw:justify-between tw:gap-2 tw:rounded-md tw:border tw:px-2.5 tw:py-1 ${
                  unlocked
                    ? "tw:border-amber-400/45 tw:bg-amber-500/15 tw:text-amber-100"
                    : "tw:border-white/10 tw:bg-white/5 tw:text-slate-400"
                }`}
              >
                <span className="tw:truncate tw:text-xs tw:font-semibold">
                  {unlocked ? "★" : "🔒"} {tier.card.nom}
                </span>
                <span className="tw:shrink-0 tw:text-[11px] tw:font-bold tw:tabular-nums">
                  {tier.minBet}+ ★
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Transparence des probabilités */}
      <div className="tw:mt-3 tw:border-t tw:border-white/10 tw:pt-2.5">
        <button
          type="button"
          onClick={() => setShowOdds((v) => !v)}
          className="tw:flex tw:w-full tw:items-center tw:justify-between tw:text-left tw:text-xs tw:font-semibold tw:text-sky-300 hover:tw:text-sky-200"
          aria-expanded={showOdds}
        >
          <span>Table des probabilités (base Gacha ×{coeff})</span>
          <span>{showOdds ? "Masquer ▲" : "Afficher ▼"}</span>
        </button>

        {showOdds && (
          <div className="tw:mt-2 tw:grid tw:grid-cols-1 tw:gap-1.5 sm:tw:grid-cols-2">
            {probTable.map((row) => (
              <div
                key={row.label}
                className="tw:flex tw:items-center tw:justify-between tw:gap-2 tw:rounded-md tw:bg-white/5 tw:px-2.5 tw:py-1 tw:text-xs"
              >
                <span className="tw:truncate tw:font-medium" style={{ color: row.color }}>
                  {row.label}{" "}
                  <span className="tw:text-[10px] tw:text-slate-400">(Gacha {row.baseGachaPercent} %)</span>
                </span>
                <span className="tw:shrink-0 tw:font-bold tw:text-white tw:tabular-nums">
                  {row.chancePercent} %{" "}
                  {row.multiplier > 1 && (
                    <span className="tw:text-[10px] tw:text-amber-300">(×{row.multiplier})</span>
                  )}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface RewardOutcomeBannerProps {
  outcome: "win" | "lose" | "push";
  title: string;
  subtitle: string;
  coinsDelta?: number;
  rewardCards?: Card[];
  unlockedExclusive?: boolean;
}

export function RewardOutcomeBanner({
  outcome,
  title,
  subtitle,
  coinsDelta,
  rewardCards = [],
  unlockedExclusive = false,
}: RewardOutcomeBannerProps) {
  const palette =
    outcome === "win"
      ? "tw:border-emerald-400/60 tw:bg-emerald-950/55"
      : outcome === "push"
        ? "tw:border-sky-400/60 tw:bg-sky-950/55"
        : "tw:border-rose-400/50 tw:bg-rose-950/45";

  return (
    <div className={`tw:rounded-xl tw:border tw:p-4 ${palette}`} role="status" aria-live="polite">
      <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2">
        <div>
          <p className="tw:text-base tw:font-extrabold tw:text-white">{title}</p>
          <p className="tw:mt-0.5 tw:text-xs tw:text-slate-200">{subtitle}</p>
        </div>
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
          {typeof coinsDelta === "number" && coinsDelta !== 0 && (
            <span
              className={`tw:rounded-full tw:border tw:px-3 tw:py-1 tw:text-xs tw:font-extrabold tw:tabular-nums ${
                coinsDelta > 0
                  ? "tw:border-emerald-400/60 tw:bg-emerald-500/20 tw:text-emerald-200"
                  : "tw:border-rose-400/50 tw:bg-rose-500/20 tw:text-rose-200"
              }`}
            >
              {coinsDelta > 0 ? `+${formatCoins(coinsDelta)}` : formatCoins(coinsDelta)} coins
            </span>
          )}
          {unlockedExclusive && (
            <span className="tw:rounded-full tw:border tw:border-amber-300 tw:bg-amber-500/25 tw:px-3 tw:py-1 tw:text-xs tw:font-extrabold tw:text-amber-200">
              ★ CARTE UNIQUE DÉBLOQUÉE !
            </span>
          )}
        </div>
      </div>

      {rewardCards.length > 0 && (
        <div className="tw:mt-3 tw:grid tw:grid-cols-1 tw:gap-2 sm:tw:grid-cols-2">
          {rewardCards.map((card, i) => {
            const safeCard = getCard(card.id) ?? card;
            return (
              <div
                key={`${safeCard.id}-${i}`}
                className="tw:flex tw:items-center tw:gap-3 tw:rounded-lg tw:border tw:border-amber-400/40 tw:bg-black/45 tw:p-2.5"
              >
                <CardSvgIllustration card={safeCard} className="tw:h-11 tw:w-11 tw:shrink-0" />
                <div className="tw:min-w-0">
                  <span className={`rarity-badge rarity-${safeCard.rarete} tw:text-[10px]`}>
                    {RARITIES[safeCard.rarete].label}
                  </span>
                  <p className="tw:mt-0.5 tw:truncate tw:text-sm tw:font-bold tw:text-white">{safeCard.nom}</p>
                  <p className="tw:text-[11px] tw:text-amber-200">Ajoutée à votre deck (+1)</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
