import { useEffect, useRef, useState } from "react";
import { CASINO_UNIQUE_TIERS } from "../../data/cards";
import type { Card } from "../../data/types";
import { formatCoins, formatCompactCoins } from "../../store/profile";
import { casinoAudio } from "../../utils/casinoAudio";
import { rollCasinoRewards } from "../../utils/casinoRewards";
import { RewardOutcomeBanner } from "./CardBetSelector";
import { CoinBetSelector } from "./CoinBetSelector";

const AMERICAN_WHEEL_ORDER = [
  "0", "28", "9", "26", "30", "11", "7", "20", "32", "17", "5", "22", "34", "15", "3", "24", "36", "13", "1",
  "00", "27", "10", "25", "29", "12", "8", "19", "31", "18", "6", "21", "33", "16", "4", "23", "35", "14", "2",
] as const;

const RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

type BetKind =
  | { type: "straight"; value: string; label: string }
  | { type: "red"; label: "Rouge" }
  | { type: "black"; label: "Noir" }
  | { type: "even"; label: "Pair" }
  | { type: "odd"; label: "Impair" }
  | { type: "low"; label: "1 à 18" }
  | { type: "high"; label: "19 à 36" }
  | { type: "dozen1"; label: "1re 12" }
  | { type: "dozen2"; label: "2e 12" }
  | { type: "dozen3"; label: "3e 12" };

function getPocketColor(pocket: string): "green" | "red" | "black" {
  if (pocket === "0" || pocket === "00") return "green";
  return RED_NUMBERS.has(Number(pocket)) ? "red" : "black";
}

function isBetWinner(bet: BetKind, pocket: string): boolean {
  if (bet.type === "straight") return bet.value === pocket;
  if (pocket === "0" || pocket === "00") return false;
  const n = Number(pocket);
  switch (bet.type) {
    case "red":
      return RED_NUMBERS.has(n);
    case "black":
      return !RED_NUMBERS.has(n);
    case "even":
      return n % 2 === 0;
    case "odd":
      return n % 2 === 1;
    case "low":
      return n >= 1 && n <= 18;
    case "high":
      return n >= 19 && n <= 36;
    case "dozen1":
      return n >= 1 && n <= 12;
    case "dozen2":
      return n >= 13 && n <= 24;
    case "dozen3":
      return n >= 25 && n <= 36;
  }
}

function createSpinPlan(startWheel: number, startBall: number) {
  const targetIndex = Math.floor(Math.random() * AMERICAN_WHEEL_ORDER.length);
  const landedPocket = AMERICAN_WHEEL_ORDER[targetIndex];
  const sliceDeg = 360 / AMERICAN_WHEEL_ORDER.length;
  const pocketCenterDeg = targetIndex * sliceDeg + sliceDeg / 2;

  const targetWheel = startWheel + 720 + Math.random() * 180;
  const finalPocketWorldAngle = (targetWheel + pocketCenterDeg) % 360;
  const targetBall = startBall - 1080 - ((((startBall % 360) - finalPocketWorldAngle) + 360) % 360);
  const startTime = performance.now();

  return { landedPocket, targetWheel, targetBall, startTime };
}

interface AmericanRouletteGameProps {
  coins: number;
  onApplyCoinOutcome: (outcome: { coinsDelta: number; rewardCards?: Card[] }) => void;
  onSpinStateChange: (spinning: boolean) => void;
  onClose: () => void;
}

export function AmericanRouletteGame({
  coins,
  onApplyCoinOutcome,
  onSpinStateChange,
  onClose,
}: AmericanRouletteGameProps) {
  const [bet, setBet] = useState(() => (coins > 0 ? Math.min(10, coins) : 10));
  const [selectedBet, setSelectedBet] = useState<BetKind>({ type: "red", label: "Rouge" });
  const [spinning, setSpinning] = useState(false);
  const [wheelAngle, setWheelAngle] = useState(0);
  const [ballAngle, setBallAngle] = useState(0);
  const [winningPocket, setWinningPocket] = useState<string | null>(null);
  const [result, setResult] = useState<{
    outcome: "win" | "lose";
    title: string;
    subtitle: string;
    coinsDelta: number;
    rewardCards: Card[];
    unlockedExclusive: boolean;
  } | null>(null);

  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      onSpinStateChange(false);
    };
  }, [onSpinStateChange]);

  const effectiveBet = coins > 0 ? Math.max(1, Math.min(bet, coins)) : 0;

  const handleSpin = () => {
    if (spinning || effectiveBet <= 0 || coins < effectiveBet) return;
    const activeBet = effectiveBet;
    const activeChoice = selectedBet;
    setResult(null);
    setWinningPocket(null);
    setSpinning(true);
    onSpinStateChange(true);
    casinoAudio.playClick();

    const startWheel = wheelAngle;
    const startBall = ballAngle;
    const { landedPocket, targetWheel, targetBall, startTime } = createSpinPlan(startWheel, startBall);
    const duration = 2800;
    let lastTickStep = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const ease = 1 - Math.pow(1 - t, 3);

      setWheelAngle(startWheel + (targetWheel - startWheel) * ease);
      setBallAngle(startBall + (targetBall - startBall) * ease);

      const step = Math.floor(ease * 22);
      if (step > lastTickStep) {
        lastTickStep = step;
        casinoAudio.playWheelTick();
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setSpinning(false);
        onSpinStateChange(false);
        setWinningPocket(landedPocket);
        evaluateRoulette(landedPocket, activeBet, activeChoice);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  const evaluateRoulette = (pocket: string, activeBet: number, choice: BetKind) => {
    const won = isBetWinner(choice, pocket);
    if (!won) {
      onApplyCoinOutcome({ coinsDelta: -activeBet });
      casinoAudio.playLose();
      setResult({
        outcome: "lose",
        title: `La bille tombe sur ${pocket} (${getPocketColor(pocket) === "green" ? "Vert" : getPocketColor(pocket) === "red" ? "Rouge" : "Noir"})`,
        subtitle: `Votre pari « ${choice.label} » est perdant (${formatCoins(activeBet)} coins perdus).`,
        coinsDelta: -activeBet,
        rewardCards: [],
        unlockedExclusive: false,
      });
      return;
    }

    const isStraight = choice.type === "straight";
    const isZeroWin = isStraight && (pocket === "0" || pocket === "00");
    const isDozen = choice.type.startsWith("dozen");
    const netCoins = isStraight ? activeBet * 35 : isDozen ? activeBet * 2 : activeBet;
    const mult = isStraight ? 3.5 : isDozen ? 2.0 : 1.25;
    const boost = isZeroWin ? 55 : isStraight ? 30 : 0;

    const rolled = rollCasinoRewards("roulette", activeBet, mult, boost);
    onApplyCoinOutcome({ coinsDelta: netCoins, rewardCards: rolled.rewardCards });
    casinoAudio.playWin(isStraight);
    setResult({
      outcome: "win",
      title: `GAGNANT ! La bille s'arrête sur ${pocket} !`,
      subtitle: `Votre pari « ${choice.label} » rapporte +${formatCoins(netCoins)} coins nets et des cartes bonus !`,
      coinsDelta: netCoins,
      rewardCards: rolled.rewardCards,
      unlockedExclusive: rolled.unlockedExclusive,
    });
  };

  const rows = [3, 2, 1];
  const cols = Array.from({ length: 12 }, (_, i) => i);

  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2">
        <div>
          <span className="tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-rose-400">
            Zone 3 · Roulette Américaine (0 &amp; 00)
          </span>
          <h2 className="tw:text-xl tw:font-extrabold tw:text-white sm:tw:text-2xl">
            Cylindre Américain &amp; Tapis de Mise
          </h2>
          <p className="tw:text-xs text-slate-300">
            38 cases (1–36 + 0 + 00) · Mises en coins · {CASINO_UNIQUE_TIERS.roulette.length} Cartes Uniques Légendaires selon la mise
          </p>
        </div>
        <button type="button" onClick={onClose} className="btn btn-secondary tw:min-h-9 tw:text-xs">
          ← Retour en salle 3D
        </button>
      </div>

      <div className="tw:grid tw:grid-cols-1 tw:gap-4 tw:rounded-2xl tw:border-2 tw:border-amber-500/50 tw:bg-gradient-to-b tw:from-emerald-950 tw:to-slate-950 tw:p-4 lg:tw:grid-cols-[260px_1fr]">
        {/* Cylindre SVG animé */}
        <div className="tw:flex tw:flex-col tw:items-center tw:justify-center tw:gap-3">
          <div className="tw:relative tw:h-56 tw:w-56">
            <svg viewBox="0 0 280 280" className="tw:h-full tw:w-full tw:drop-shadow-xl" aria-label="Cylindre de roulette américaine">
              <circle cx="140" cy="140" r="136" fill="#451a03" stroke="#f59e0b" strokeWidth="5" />
              <g transform={`rotate(${wheelAngle} 140 140)`}>
                {AMERICAN_WHEEL_ORDER.map((pocket, idx) => {
                  const slice = (Math.PI * 2) / AMERICAN_WHEEL_ORDER.length;
                  const a1 = idx * slice - Math.PI / 2;
                  const a2 = a1 + slice;
                  const rOuter = 122;
                  const x1 = 140 + Math.cos(a1) * rOuter;
                  const y1 = 140 + Math.sin(a1) * rOuter;
                  const x2 = 140 + Math.cos(a2) * rOuter;
                  const y2 = 140 + Math.sin(a2) * rOuter;
                  const c = getPocketColor(pocket);
                  const fill = c === "green" ? "#059669" : c === "red" ? "#b91c1c" : "#111827";
                  const textAngle = ((idx + 0.5) * 360) / AMERICAN_WHEEL_ORDER.length;
                  return (
                    <g key={pocket}>
                      <path
                        d={`M 140 140 L ${x1} ${y1} A ${rOuter} ${rOuter} 0 0 1 ${x2} ${y2} Z`}
                        fill={fill}
                        stroke="#fbbf24"
                        strokeWidth="0.9"
                      />
                      <text
                        x="140"
                        y="33"
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="7.5"
                        fontWeight="800"
                        transform={`rotate(${textAngle} 140 140)`}
                      >
                        {pocket}
                      </text>
                    </g>
                  );
                })}
                <circle cx="140" cy="140" r="64" fill="#78350f" stroke="#fbbf24" strokeWidth="3" />
                <circle cx="140" cy="140" r="18" fill="#fbbf24" />
              </g>

              {/* Bille d'ivoire */}
              <g transform={`rotate(${ballAngle} 140 140)`}>
                <circle cx="140" cy="48" r="6.5" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
              </g>
            </svg>

            {winningPocket && (
              <div className="tw:absolute tw:left-1/2 tw:top-1/2 -tw:translate-x-1/2 -tw:translate-y-1/2 tw:rounded-full tw:border-2 tw:border-amber-300 tw:bg-black/90 tw:px-3 tw:py-1 tw:text-sm tw:font-black tw:text-amber-300">
                {winningPocket}
              </div>
            )}
          </div>

          <div className="tw:text-center">
            <p className="tw:text-xs tw:text-slate-300">
              Pari actif : <strong className="tw:text-amber-300">{selectedBet.label}</strong>
            </p>
            <button
              type="button"
              onClick={handleSpin}
              disabled={spinning || effectiveBet <= 0}
              data-henri-help="Choisis d'abord une mise en coins juste en dessous. Plus de coins ? Défausse tes doublons dans ta Collection pour en gagner."
              className="btn tw:mt-2 tw:w-full tw:border-2 tw:border-amber-300 tw:bg-amber-500 tw:font-black tw:text-slate-950 hover:tw:bg-amber-400"
            >
              {spinning
                ? "La bille tourne…"
                : effectiveBet <= 0
                  ? "Coins insuffisants"
                  : `Lancer la bille (${formatCoins(effectiveBet)} coins)`}
            </button>
          </div>
        </div>

        {/* Grille de paris interactive où poser ses jetons */}
        <div className="tw:flex tw:flex-col tw:justify-center tw:gap-2">
          <p className="tw:text-xs tw:font-bold tw:text-emerald-200">
            Cliquez sur une case du tapis pour y placer votre mise en coins :
          </p>

          <div className="tw:overflow-x-auto">
            <div className="tw:grid tw:min-w-[520px] tw:grid-cols-[52px_1fr] tw:gap-1.5">
              {/* Colonne 0 et 00 */}
              <div className="tw:grid tw:grid-rows-2 tw:gap-1.5">
                {(["0", "00"] as const).map((zeroVal) => {
                  const active = selectedBet.type === "straight" && selectedBet.value === zeroVal;
                  return (
                    <button
                      key={zeroVal}
                      type="button"
                      disabled={spinning}
                      onClick={() =>
                        setSelectedBet({ type: "straight", value: zeroVal, label: `Numéro ${zeroVal}` })
                      }
                      className={`tw:relative tw:flex tw:items-center tw:justify-center tw:rounded-md tw:border tw:text-sm tw:font-black tw:text-white ${
                        active
                          ? "tw:border-amber-300 tw:bg-emerald-600 tw:ring-2 tw:ring-amber-300"
                          : "tw:border-emerald-400/50 tw:bg-emerald-800 hover:tw:bg-emerald-700"
                      }`}
                    >
                      {zeroVal}
                      {active && effectiveBet > 0 && (
                        <span
                          title={`Mise : ${formatCoins(effectiveBet)} coins`}
                          className="tw:absolute tw:-right-1 tw:-top-1 tw:whitespace-nowrap tw:rounded-full tw:bg-amber-400 tw:px-1 tw:text-[9px] tw:font-black tw:text-slate-950"
                        >
                          🪙{formatCompactCoins(effectiveBet)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Grille 1..36 */}
              <div className="tw:grid tw:grid-cols-12 tw:gap-1">
                {rows.map((rowOffset) =>
                  cols.map((colIdx) => {
                    const num = String(colIdx * 3 + rowOffset);
                    const isRed = RED_NUMBERS.has(Number(num));
                    const active = selectedBet.type === "straight" && selectedBet.value === num;
                    return (
                      <button
                        key={num}
                        type="button"
                        disabled={spinning}
                        onClick={() =>
                          setSelectedBet({ type: "straight", value: num, label: `Numéro ${num}` })
                        }
                        className={`tw:relative tw:flex tw:h-10 tw:items-center tw:justify-center tw:rounded tw:border tw:text-xs tw:font-bold tw:text-white ${
                          isRed ? "tw:bg-red-800 hover:tw:bg-red-700" : "tw:bg-slate-900 hover:tw:bg-slate-800"
                        } ${active ? "tw:border-amber-300 tw:ring-2 tw:ring-amber-300" : "tw:border-white/20"}`}
                      >
                        {num}
                        {active && effectiveBet > 0 && (
                          <span
                            title={`Mise : ${formatCoins(effectiveBet)} coins`}
                            className="tw:absolute tw:-right-1 tw:-top-1 tw:whitespace-nowrap tw:rounded-full tw:bg-amber-400 tw:px-1 tw:text-[9px] tw:font-black tw:text-slate-950"
                          >
                            🪙{formatCompactCoins(effectiveBet)}
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Douzaines */}
          <div className="tw:grid tw:grid-cols-3 tw:gap-1.5">
            {(
              [
                { type: "dozen1", label: "1re 12" },
                { type: "dozen2", label: "2e 12" },
                { type: "dozen3", label: "3e 12" },
              ] as const
            ).map((d) => {
              const active = selectedBet.type === d.type;
              return (
                <button
                  key={d.type}
                  type="button"
                  disabled={spinning}
                  onClick={() => setSelectedBet(d)}
                  className={`tw:rounded-md tw:border tw:py-1.5 tw:text-xs tw:font-bold ${
                    active
                      ? "tw:border-amber-300 tw:bg-amber-500/25 tw:text-amber-200"
                      : "tw:border-white/20 tw:bg-black/35 tw:text-slate-200 hover:tw:bg-white/10"
                  }`}
                >
                  {d.label} {active && effectiveBet > 0 ? `(🪙${formatCompactCoins(effectiveBet)})` : ""}
                </button>
              );
            })}
          </div>

          {/* Chances simples */}
          <div className="tw:grid tw:grid-cols-3 tw:gap-1.5 sm:tw:grid-cols-6">
            {(
              [
                { type: "low", label: "1 à 18" },
                { type: "even", label: "Pair" },
                { type: "red", label: "Rouge" },
                { type: "black", label: "Noir" },
                { type: "odd", label: "Impair" },
                { type: "high", label: "19 à 36" },
              ] as const
            ).map((opt) => {
              const active = selectedBet.type === opt.type;
              return (
                <button
                  key={opt.type}
                  type="button"
                  disabled={spinning}
                  onClick={() => setSelectedBet(opt)}
                  className={`tw:rounded-md tw:border tw:py-2 tw:text-xs tw:font-bold ${
                    opt.type === "red"
                      ? "tw:bg-red-900/80 tw:text-white"
                      : opt.type === "black"
                        ? "tw:bg-slate-950 tw:text-white"
                        : "tw:bg-black/40 tw:text-slate-100"
                  } ${active ? "tw:border-amber-300 tw:ring-2 tw:ring-amber-300" : "tw:border-white/20 hover:tw:border-amber-400/50"}`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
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
        game="roulette"
        coins={coins}
        bet={bet}
        onChangeBet={setBet}
        disabled={spinning}
        bonusMultiplier={selectedBet.type === "straight" ? 2.5 : selectedBet.type.startsWith("dozen") ? 1.5 : 1}
      />
    </div>
  );
}
