import { useEffect, useMemo, useRef, useState } from "react";
import { CASINO_UNIQUE_TIERS } from "../../data/cards";
import type { Card } from "../../data/types";
import { computeBlackjackMoveAdvice } from "../../utils/casinoAdvisorAI";
import { casinoAudio } from "../../utils/casinoAudio";
import {
  applyWagerOutcomeToCollection,
  computeStakePower,
  countWagerCards,
  rollCasinoRewards,
  totalCardsInCollection,
  type CardWagerItem,
} from "../../utils/casinoRewards";
import { CardBetSelector, RewardOutcomeBanner } from "./CardBetSelector";

type Suit = "♠" | "♥" | "♦" | "♣";
type Rank = "A" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "J" | "Q" | "K";

interface PlayingCard {
  suit: Suit;
  rank: Rank;
}

const SUITS: Suit[] = ["♠", "♥", "♦", "♣"];
const SUIT_LABELS: Record<Suit, string> = { "♠": "Pique", "♥": "Cœur", "♦": "Carreau", "♣": "Trèfle" };
const RANKS: Rank[] = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

function buildShuffledShoe(): PlayingCard[] {
  const shoe: PlayingCard[] = [];
  for (let d = 0; d < 2; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        shoe.push({ suit, rank });
      }
    }
  }
  for (let i = shoe.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
  }
  return shoe;
}

function handValue(hand: PlayingCard[]): number {
  let sum = 0;
  let aces = 0;
  for (const c of hand) {
    if (c.rank === "A") {
      aces += 1;
      sum += 11;
    } else if (c.rank === "K" || c.rank === "Q" || c.rank === "J") {
      sum += 10;
    } else {
      sum += Number(c.rank);
    }
  }
  while (sum > 21 && aces > 0) {
    sum -= 10;
    aces -= 1;
  }
  return sum;
}

function PlayingCardView({ card, hidden = false }: { card: PlayingCard; hidden?: boolean }) {
  if (hidden) {
    return (
      <div
        aria-label="Carte cachée du croupier"
        className="tw:flex tw:h-24 tw:w-16 tw:items-center tw:justify-center tw:rounded-lg tw:border-2 tw:border-amber-400/60 tw:bg-gradient-to-br tw:from-indigo-950 tw:to-slate-900 tw:shadow-md"
      >
        <span aria-hidden="true" className="tw:text-xl tw:text-amber-300">✦</span>
      </div>
    );
  }
  const isRed = card.suit === "♥" || card.suit === "♦";
  return (
    <div
      aria-label={`${card.rank} de ${SUIT_LABELS[card.suit]}`}
      className="tw:flex tw:h-24 tw:w-16 tw:flex-col tw:justify-between tw:rounded-lg tw:border tw:border-slate-300 tw:bg-white tw:p-1.5 tw:shadow-md"
    >
      <span aria-hidden="true" className={`tw:text-xs tw:font-black ${isRed ? "tw:text-red-600" : "tw:text-slate-900"}`}>
        {card.rank}
        {card.suit}
      </span>
      <span aria-hidden="true" className={`tw:self-center tw:text-2xl ${isRed ? "tw:text-red-600" : "tw:text-slate-900"}`}>
        {card.suit}
      </span>
      <span aria-hidden="true" className={`tw:self-end tw:text-xs tw:font-black ${isRed ? "tw:text-red-600" : "tw:text-slate-900"}`}>
        {card.rank}
      </span>
    </div>
  );
}

interface BlackjackGameProps {
  collection: Record<string, number>;
  onUpdateCollection: (next: Record<string, number>) => void;
  onRequestRescuePack: () => void;
  onClose: () => void;
}

export function BlackjackGame({
  collection,
  onUpdateCollection,
  onRequestRescuePack,
  onClose,
}: BlackjackGameProps) {
  const [wager, setWager] = useState<CardWagerItem[]>([]);
  const [phase, setPhase] = useState<"betting" | "player" | "dealer" | "finished">("betting");
  const [shoe, setShoe] = useState<PlayingCard[]>(() => buildShuffledShoe());
  const [playerHand, setPlayerHand] = useState<PlayingCard[]>([]);
  const [dealerHand, setDealerHand] = useState<PlayingCard[]>([]);
  const [doubled, setDoubled] = useState(false);
  const [result, setResult] = useState<{
    outcome: "win" | "lose" | "push";
    title: string;
    subtitle: string;
    rewardCards: Card[];
    unlockedExclusive: boolean;
  } | null>(null);

  const timerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const totalBet = countWagerCards(wager);
  const spareCardsCount = totalCardsInCollection(collection) - totalBet;
  const canDouble = phase === "player" && playerHand.length === 2 && !doubled && spareCardsCount >= 1;

  const finishRound = (
    pHand: PlayingCard[],
    dHand: PlayingCard[],
    activeWager: CardWagerItem[],
    wasNaturalBlackjack = false,
    wasDoubled = false
  ) => {
    const pScore = handValue(pHand);
    const dScore = handValue(dHand);
    const activePower = computeStakePower(activeWager);
    setPhase("finished");

    if (pScore > 21) {
      const next = applyWagerOutcomeToCollection(collection, activeWager, "lose");
      onUpdateCollection(next);
      setWager([]);
      casinoAudio.playLose();
      setResult({
        outcome: "lose",
        title: `Vous dépassez 21 (${pScore}) !`,
        subtitle: "Les cartes misées sont perdues. Retentez votre main !",
        rewardCards: [],
        unlockedExclusive: false,
      });
      return;
    }

    if (dScore > 21 || pScore > dScore) {
      const mult = (wasNaturalBlackjack ? 2.8 : 1.4) * (wasDoubled ? 1.5 : 1);
      const boost = wasNaturalBlackjack ? 25 : wasDoubled ? 12 : 0;
      const rolled = rollCasinoRewards("blackjack", activePower, mult, boost);
      const next = applyWagerOutcomeToCollection(collection, activeWager, "win", rolled.rewardCards);
      onUpdateCollection(next);
      setWager([]);
      casinoAudio.playWin(wasNaturalBlackjack);
      setResult({
        outcome: "win",
        title: wasNaturalBlackjack
          ? "BLACKJACK NATUREL (21) !"
          : dScore > 21
            ? `Le croupier saute (${dScore}) — Victoire !`
            : `Victoire ${pScore} contre ${dScore} !`,
        subtitle: "Votre mise en cartes est conservée et vous remportez de nouvelles cartes.",
        rewardCards: rolled.rewardCards,
        unlockedExclusive: rolled.unlockedExclusive,
      });
      return;
    }

    if (pScore === dScore) {
      setWager([]);
      casinoAudio.playClick();
      setResult({
        outcome: "push",
        title: `Égalité (${pScore} – ${dScore})`,
        subtitle: "Push : vous récupérez l'intégralité de vos cartes misées.",
        rewardCards: [],
        unlockedExclusive: false,
      });
      return;
    }

    const next = applyWagerOutcomeToCollection(collection, activeWager, "lose");
    onUpdateCollection(next);
    setWager([]);
    casinoAudio.playLose();
    setResult({
      outcome: "lose",
      title: `Le croupier gagne (${dScore} contre ${pScore})`,
      subtitle: "Les cartes misées sont consommées par la banque.",
      rewardCards: [],
      unlockedExclusive: false,
    });
  };

  const runDealerTurn = (
    pHand: PlayingCard[],
    dHand: PlayingCard[],
    remainingShoe: PlayingCard[],
    activeWager: CardWagerItem[],
    wasDoubled: boolean
  ) => {
    setPhase("dealer");
    const currentDealer = [...dHand];
    const currentShoe = [...remainingShoe];

    // Le croupier tire tant que son score est < 17 et s'arrête à 17+
    while (handValue(currentDealer) < 17 && currentShoe.length > 0) {
      const drawn = currentShoe.pop()!;
      currentDealer.push(drawn);
    }

    timerRef.current = window.setTimeout(() => {
      casinoAudio.playCardDeal();
      setDealerHand(currentDealer);
      setShoe(currentShoe);
      finishRound(pHand, currentDealer, activeWager, false, wasDoubled);
    }, 550);
  };

  const handleDeal = () => {
    if (totalBet === 0) return;
    setResult(null);
    setDoubled(false);

    const freshShoe = shoe.length < 16 ? buildShuffledShoe() : [...shoe];
    const pHand = [freshShoe.pop()!, freshShoe.pop()!];
    const dHand = [freshShoe.pop()!, freshShoe.pop()!];
    setShoe(freshShoe);
    setPlayerHand(pHand);
    setDealerHand(dHand);
    casinoAudio.playCardDeal();

    const pScore = handValue(pHand);
    if (pScore === 21) {
      finishRound(pHand, dHand, wager, true, false);
    } else {
      setPhase("player");
    }
  };

  const handleHit = () => {
    if (phase !== "player") return;
    const currentShoe = [...shoe];
    const nextCard = currentShoe.pop()!;
    const nextHand = [...playerHand, nextCard];
    setShoe(currentShoe);
    setPlayerHand(nextHand);
    casinoAudio.playCardDeal();

    if (handValue(nextHand) > 21) {
      finishRound(nextHand, dealerHand, wager, false, doubled);
    } else if (handValue(nextHand) === 21) {
      runDealerTurn(nextHand, dealerHand, currentShoe, wager, doubled);
    }
  };

  const handleStand = () => {
    if (phase !== "player") return;
    runDealerTurn(playerHand, dealerHand, shoe, wager, doubled);
  };

  const handleDouble = () => {
    if (!canDouble) return;
    // Ajoute 1 carte supplémentaire de la réserve pour doubler la mise
    const nextWager = wager.map((w) => ({ ...w }));
    let added = false;
    for (const [cardId, owned] of Object.entries(collection)) {
      const used = nextWager.find((w) => w.cardId === cardId)?.count ?? 0;
      if (owned - used > 0) {
        const existing = nextWager.find((w) => w.cardId === cardId);
        if (existing) existing.count += 1;
        else nextWager.push({ cardId, count: 1 });
        added = true;
        break;
      }
    }
    if (!added) return;

    setWager(nextWager);
    setDoubled(true);
    const currentShoe = [...shoe];
    const nextCard = currentShoe.pop()!;
    const nextHand = [...playerHand, nextCard];
    setShoe(currentShoe);
    setPlayerHand(nextHand);
    casinoAudio.playBet();

    if (handValue(nextHand) > 21) {
      finishRound(nextHand, dealerHand, nextWager, false, true);
    } else {
      runDealerTurn(nextHand, dealerHand, currentShoe, nextWager, true);
    }
  };

  const playerScore = handValue(playerHand);
  const dealerVisibleScore =
    phase === "player" && dealerHand.length > 0 ? handValue([dealerHand[0]]) : handValue(dealerHand);
  const moveAdvice = useMemo(
    () =>
      phase === "player"
        ? computeBlackjackMoveAdvice(playerHand, dealerHand[0], shoe, canDouble)
        : null,
    [phase, playerHand, dealerHand, shoe, canDouble],
  );

  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2">
        <div>
          <span className="tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-emerald-400">
            Zone 2 · Blackjack
          </span>
          <h2 className="tw:text-xl tw:font-extrabold tw:text-white sm:tw:text-2xl">
            Table VIP Blackjack 21
          </h2>
          <p className="tw:text-xs tw:text-slate-300">
            Le croupier tire jusqu&apos;à 16 et s&apos;arrête à 17 · {CASINO_UNIQUE_TIERS.blackjack.length} Cartes Uniques Légendaires selon la puissance misée
          </p>
        </div>
        <button type="button" onClick={onClose} className="btn btn-secondary tw:min-h-9 tw:text-xs">
          ← Retour en salle 3D
        </button>
      </div>

      {/* Tapis vert de Blackjack */}
      <div className="tw:rounded-2xl tw:border-2 tw:border-amber-500/50 tw:bg-gradient-to-b tw:from-emerald-950 tw:to-emerald-900/90 tw:p-5 tw:shadow-[0_0_40px_rgba(16,185,129,0.18)]">
        {/* Main du croupier */}
        <div className="tw:flex tw:flex-col tw:items-center tw:gap-2">
          <div className="tw:flex tw:items-center tw:gap-2">
            <span className="tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-emerald-200">
              Croupier
            </span>
            {dealerHand.length > 0 && (
              <span className="tw:rounded-full tw:bg-black/45 tw:px-2.5 tw:py-0.5 tw:text-xs tw:font-extrabold tw:text-amber-200">
                {dealerVisibleScore}
                {phase === "player" ? " + ?" : ""}
              </span>
            )}
          </div>
          <div className="tw:flex tw:min-h-24 tw:flex-wrap tw:justify-center tw:gap-2.5">
            {dealerHand.length === 0 ? (
              <p className="tw:self-center tw:text-xs tw:text-emerald-200/70">En attente de distribution…</p>
            ) : (
              dealerHand.map((c, idx) => (
                <PlayingCardView key={idx} card={c} hidden={phase === "player" && idx === 1} />
              ))
            )}
          </div>
        </div>

        <div className="tw:my-4 tw:border-t tw:border-amber-400/25" />

        {/* Main du joueur */}
        <div className="tw:flex tw:flex-col tw:items-center tw:gap-2">
          <div className="tw:flex tw:items-center tw:gap-2">
            <span className="tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-white">
              Votre Main
            </span>
            {playerHand.length > 0 && (
              <span
                className={`tw:rounded-full tw:px-2.5 tw:py-0.5 tw:text-xs tw:font-extrabold ${
                  playerScore > 21
                    ? "tw:bg-red-900 tw:text-red-200"
                    : playerScore === 21
                      ? "tw:bg-amber-500 tw:text-slate-950"
                      : "tw:bg-black/45 tw:text-white"
                }`}
              >
                {playerScore}
              </span>
            )}
          </div>
          <div className="tw:flex tw:min-h-24 tw:flex-wrap tw:justify-center tw:gap-2.5">
            {playerHand.length === 0 ? (
              <p className="tw:self-center tw:text-xs tw:text-emerald-200/70">
                Misez au moins 1 carte puis cliquez sur Distribuer
              </p>
            ) : (
              playerHand.map((c, idx) => <PlayingCardView key={idx} card={c} />)
            )}
          </div>
        </div>

        {/* Contrôles d'action */}
        <div className="tw:mt-5 tw:flex tw:flex-wrap tw:items-center tw:justify-center tw:gap-2.5">
          {(phase === "betting" || phase === "finished") && (
            <button
              type="button"
              onClick={handleDeal}
              disabled={totalBet === 0}
              data-henri-help="Sélectionne d'abord des cartes à miser juste en dessous, puis clique sur « Distribuer les cartes »."
              className="btn tw:border-2 tw:border-amber-300 tw:bg-amber-500 tw:font-black tw:text-slate-950 hover:tw:bg-amber-400"
            >
              {totalBet === 0 ? "Sélectionnez des cartes à miser" : "Distribuer les cartes"}
            </button>
          )}

          {phase === "player" && moveAdvice && (
            <p
              className="tw:mt-3 tw:rounded-lg tw:border tw:border-emerald-400/35 tw:bg-black/35 tw:px-3 tw:py-1.5 tw:text-center tw:text-xs tw:text-emerald-100"
              role="status"
            >
              <span className="tw:font-extrabold tw:text-emerald-300">🤖 Conseil IA : {moveAdvice.label}</span>
              {" · "}
              <span className="tw:text-slate-200">{moveAdvice.reason}</span>
            </p>
          )}

          {phase === "player" && (
            <>
              <button type="button" onClick={handleHit} className="btn btn-primary">
                Tirer (Hit)
              </button>
              <button type="button" onClick={handleStand} className="btn btn-secondary">
                Rester (Stand)
              </button>
              <button
                type="button"
                onClick={handleDouble}
                disabled={!canDouble}
                title={canDouble ? "Ajouter 1 carte de mise et tirer une dernière carte" : "Nécessite 1 carte libre supplémentaire"}
                className="btn tw:border tw:border-amber-400/60 tw:bg-amber-500/20 tw:text-amber-200 hover:tw:bg-amber-500/30"
              >
                Doubler (Double)
              </button>
            </>
          )}
        </div>
      </div>

      {result && (
        <RewardOutcomeBanner
          outcome={result.outcome}
          title={result.title}
          subtitle={result.subtitle}
          rewardCards={result.rewardCards}
          unlockedExclusive={result.unlockedExclusive}
        />
      )}

      <CardBetSelector
        game="blackjack"
        collection={collection}
        wager={wager}
        onChangeWager={setWager}
        disabled={phase === "player" || phase === "dealer"}
        onRequestRescuePack={onRequestRescuePack}
        bonusMultiplier={doubled ? 1.5 : 1}
      />
    </div>
  );
}
