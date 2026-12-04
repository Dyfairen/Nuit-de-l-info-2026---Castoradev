import { useEffect, useRef, useState } from "react";
import { CASINO_UNIQUE_TIERS } from "../../data/cards";
import type { Card } from "../../data/types";
import { formatCoins } from "../../store/profile";
import { casinoAudio } from "../../utils/casinoAudio";
import { henriReactToCards, henriSay } from "../../henri/henriBus";
import { CASINO_LOSE_FACTS, pickFact } from "../../henri/henriFacts";
import { rollCasinoRewards } from "../../utils/casinoRewards";
import { RewardOutcomeBanner } from "./CardBetSelector";
import { CoinBetSelector } from "./CoinBetSelector";

interface SlotSymbol {
  id: string;
  glyph: string;
  label: string;
  tier: "mega" | "high" | "standard";
  weight: number;
}

const SLOT_SYMBOLS: SlotSymbol[] = [
  { id: "crown", glyph: "👑", label: "Couronne Dorée", tier: "mega", weight: 1 },
  { id: "seven", glyph: "777", label: "Triple Sept", tier: "mega", weight: 2 },
  { id: "diamond", glyph: "💎", label: "Diamant", tier: "high", weight: 3 },
  { id: "atom", glyph: "⚛️", label: "Atome", tier: "high", weight: 4 },
  { id: "rocket", glyph: "🚀", label: "Fusée", tier: "standard", weight: 5 },
  { id: "card", glyph: "🃏", label: "Joker", tier: "standard", weight: 6 },
];

function pickWeightedSymbol(): SlotSymbol {
  const total = SLOT_SYMBOLS.reduce((sum, s) => sum + s.weight, 0);
  let r = Math.random() * total;
  for (const sym of SLOT_SYMBOLS) {
    r -= sym.weight;
    if (r <= 0) return sym;
  }
  return SLOT_SYMBOLS[SLOT_SYMBOLS.length - 1];
}

interface SlotMachineGameProps {
  coins: number;
  onApplyCoinOutcome: (outcome: { coinsDelta: number; rewardCards?: Card[] }) => void;
  onSpinStateChange: (spinning: boolean) => void;
  onClose: () => void;
}

export function SlotMachineGame({
  coins,
  onApplyCoinOutcome,
  onSpinStateChange,
  onClose,
}: SlotMachineGameProps) {
  const [bet, setBet] = useState(() => (coins > 0 ? Math.min(10, coins) : 10));
  const [reels, setReels] = useState<[SlotSymbol, SlotSymbol, SlotSymbol]>([
    SLOT_SYMBOLS[0],
    SLOT_SYMBOLS[1],
    SLOT_SYMBOLS[2],
  ]);
  const [spinning, setSpinning] = useState(false);
  const [leverPulled, setLeverPulled] = useState(false);
  const [result, setResult] = useState<{
    outcome: "win" | "lose";
    title: string;
    subtitle: string;
    coinsDelta: number;
    rewardCards: Card[];
    unlockedExclusive: boolean;
  } | null>(null);

  const intervalsRef = useRef<number[]>([]);
  const timeoutsRef = useRef<number[]>([]);

  useEffect(() => {
    const intervals = intervalsRef.current;
    const timeouts = timeoutsRef.current;
    return () => {
      intervals.forEach((id) => window.clearInterval(id));
      timeouts.forEach((id) => window.clearTimeout(id));
      onSpinStateChange(false);
    };
  }, [onSpinStateChange]);

  const effectiveBet = coins > 0 ? Math.max(1, Math.min(bet, coins)) : 0;

  const handleSpin = () => {
    if (spinning || effectiveBet <= 0 || coins < effectiveBet) return;
    const activeBet = effectiveBet;
    setResult(null);
    setSpinning(true);
    setLeverPulled(true);
    onSpinStateChange(true);
    casinoAudio.playClick();

    const finalReels: [SlotSymbol, SlotSymbol, SlotSymbol] = [
      pickWeightedSymbol(),
      pickWeightedSymbol(),
      pickWeightedSymbol(),
    ];

    const locked = [false, false, false];
    const tickInterval = window.setInterval(() => {
      casinoAudio.playReelTick();
      setReels((prev) => [
        locked[0] ? prev[0] : SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
        locked[1] ? prev[1] : SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
        locked[2] ? prev[2] : SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
      ]);
    }, 85);
    intervalsRef.current.push(tickInterval);

    [900, 1450, 2000].forEach((delay, idx) => {
      const t = window.setTimeout(() => {
        locked[idx] = true;
        setReels((prev) => {
          const copy: [SlotSymbol, SlotSymbol, SlotSymbol] = [...prev] as [SlotSymbol, SlotSymbol, SlotSymbol];
          copy[idx] = finalReels[idx];
          return copy;
        });

        if (idx === 2) {
          window.clearInterval(tickInterval);
          setLeverPulled(false);
          setSpinning(false);
          onSpinStateChange(false);
          evaluateSpin(finalReels, activeBet);
        }
      }, delay);
      timeoutsRef.current.push(t);
    });
  };

  const evaluateSpin = (finalReels: [SlotSymbol, SlotSymbol, SlotSymbol], activeBet: number) => {
    const [r0, r1, r2] = finalReels;
    const allThree = r0.id === r1.id && r1.id === r2.id;
    const twoMatch = !allThree && (r0.id === r1.id || r1.id === r2.id || r0.id === r2.id);

    if (allThree) {
      const isMega = r0.tier === "mega";
      const netCoins = activeBet * (isMega ? 9 : 4);
      const rolled = rollCasinoRewards("slot", activeBet, isMega ? 3.5 : 2.3, isMega ? 35 : 15);
      onApplyCoinOutcome({ coinsDelta: netCoins, rewardCards: rolled.rewardCards });
      casinoAudio.playWin(true);
      henriReactToCards(rolled.rewardCards);
      setResult({
        outcome: "win",
        title: isMega ? `MEGA JACKPOT ×3 (${r0.glyph}) !` : `TRIPLE ALIGNEMENT (${r0.glyph}) !`,
        subtitle: `Vous remportez +${formatCoins(netCoins)} coins nets et de précieuses cartes bonus !`,
        coinsDelta: netCoins,
        rewardCards: rolled.rewardCards,
        unlockedExclusive: rolled.unlockedExclusive,
      });
      return;
    }

    if (twoMatch) {
      const netCoins = activeBet;
      const rolled = rollCasinoRewards("slot", activeBet, 1.2, 0);
      onApplyCoinOutcome({ coinsDelta: netCoins, rewardCards: rolled.rewardCards });
      casinoAudio.playWin(false);
      henriReactToCards(rolled.rewardCards);
      setResult({
        outcome: "win",
        title: "Paire gagnante !",
        subtitle: `2 rouleaux identiques : +${formatCoins(netCoins)} coins nets et une carte bonus !`,
        coinsDelta: netCoins,
        rewardCards: rolled.rewardCards,
        unlockedExclusive: rolled.unlockedExclusive,
      });
      return;
    }

    onApplyCoinOutcome({ coinsDelta: -activeBet });
    casinoAudio.playLose();
    henriSay({ kind: "reaction", mood: "sad", text: pickFact(CASINO_LOSE_FACTS) });
    setResult({
      outcome: "lose",
      title: "Aucun alignement cette fois…",
      subtitle: `Votre mise de ${formatCoins(activeBet)} coins est perdue. Retentez votre chance ou ajustez votre mise !`,
      coinsDelta: -activeBet,
      rewardCards: [],
      unlockedExclusive: false,
    });
  };

  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2">
        <div>
          <span className="tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-amber-400">
            Zone 1 · Machine à sous
          </span>
          <h2 className="tw:text-xl tw:font-extrabold tw:text-white sm:tw:text-2xl">
            Bandit Manchot du Musée
          </h2>
          <p className="tw:text-xs text-slate-300">
            Mises en coins · {CASINO_UNIQUE_TIERS.slot.length} Cartes Uniques Légendaires débloquables selon votre mise
          </p>
        </div>
        <button type="button" onClick={onClose} className="btn btn-secondary tw:min-h-9 tw:text-xs">
          ← Retour en salle 3D
        </button>
      </div>

      {/* Corps de la machine à sous + Levier interactif */}
      <div className="tw:flex tw:items-center tw:justify-center tw:gap-4 tw:rounded-2xl tw:border-2 tw:border-amber-500/60 tw:bg-gradient-to-b tw:from-red-950/90 tw:via-slate-950 tw:to-red-950/90 tw:p-5 tw:shadow-[0_0_40px_rgba(245,158,11,0.2)]">
        <div className="tw:flex-1 tw:max-w-lg">
          <div className="tw:mb-3 tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-1 tw:rounded-lg tw:border tw:border-amber-400/30 tw:bg-black/50 tw:px-3 py-1.5 tw:text-[11px] tw:font-bold tw:text-amber-200">
            <span>3× 👑/777 = ×10 coins</span>
            <span>3× Idem = ×5 coins</span>
            <span>2× Idem = ×2 coins</span>
          </div>

          <div className="tw:grid tw:grid-cols-3 tw:gap-3 tw:rounded-xl tw:border-2 tw:border-amber-400/70 tw:bg-amber-50/95 tw:p-3 tw:shadow-inner">
            {reels.map((sym, idx) => (
              <div
                key={idx}
                className={`tw:flex tw:h-24 tw:flex-col tw:items-center tw:justify-center tw:rounded-lg tw:border-2 tw:border-amber-600/50 tw:bg-gradient-to-b tw:from-white tw:to-amber-100 tw:shadow ${
                  spinning ? "tw:animate-pulse" : ""
                }`}
              >
                <span className="tw:text-3xl tw:font-black tw:text-slate-900 sm:tw:text-4xl">{sym.glyph}</span>
                <span className="tw:mt-1 tw:text-[10px] tw:font-bold tw:text-amber-900">{sym.label}</span>
              </div>
            ))}
          </div>

          <div className="tw:mt-4 tw:flex tw:flex-wrap tw:items-center tw:justify-center tw:gap-3">
            <button
              type="button"
              onClick={handleSpin}
              disabled={spinning || effectiveBet <= 0}
              data-henri-help="Choisis d'abord une mise en coins juste en dessous. Plus de coins ? Défausse tes doublons dans ta Collection pour en gagner."
              className="btn tw:min-w-44 tw:border-2 tw:border-amber-300 tw:bg-gradient-to-r tw:from-amber-500 tw:to-yellow-400 tw:text-slate-950 tw:font-black tw:shadow-lg hover:tw:from-amber-400 hover:tw:to-yellow-300"
            >
              {spinning
                ? "Rotation des rouleaux…"
                : effectiveBet <= 0
                  ? "Coins insuffisants"
                  : `SPIN · Miser ${formatCoins(effectiveBet)} coins`}
            </button>
          </div>
        </div>

        {/* Levier cliquable */}
        <button
          type="button"
          onClick={handleSpin}
          disabled={spinning || effectiveBet <= 0}
          data-henri-help="Choisis d'abord une mise en coins juste en dessous. Plus de coins ? Défausse tes doublons dans ta Collection pour en gagner."
          title="Tirer le levier pour lancer"
          aria-label="Tirer le levier de la machine à sous"
          className="tw:hidden sm:tw:flex tw:flex-col tw:items-center tw:justify-center tw:gap-1 tw:rounded-xl tw:border tw:border-amber-400/30 tw:bg-black/40 tw:p-2.5 disabled:tw:opacity-45"
        >
          <span
            className={`tw:h-7 tw:w-7 tw:rounded-full tw:border-2 tw:border-amber-200 tw:bg-red-600 tw:shadow-md tw:transition-transform tw:duration-300 ${
              leverPulled ? "tw:translate-y-12" : "tw:translate-y-0"
            }`}
          />
          <span className="tw:h-16 tw:w-2 tw:rounded-full tw:bg-gradient-to-b tw:from-slate-200 tw:to-slate-500" />
          <span className="tw:text-[10px] tw:font-bold tw:uppercase tw:text-amber-300">Levier</span>
        </button>
      </div>

      {result && (
        <RewardOutcomeBanner
          outcome={result.outcome}
          title={result.title}
          subtitle={result.subtitle}
          coinsDelta={result.coinsDelta}
          rewardCards={result.rewardCards}
          unlockedExclusive={result.unlockedExclusive}
        />
      )}

      <CoinBetSelector
        game="slot"
        coins={coins}
        bet={bet}
        onChangeBet={setBet}
        disabled={spinning}
      />
    </div>
  );
}
