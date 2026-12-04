import { useState } from "react";
import { CASINO_EXCLUSIVE_CARDS } from "../../data/cards";
import type { CasinoGameId } from "../../data/types";
import { casinoAudio } from "../../utils/casinoAudio";
import { getCasinoProbabilityTable } from "../../utils/casinoRewards";

interface CoinBetSelectorProps {
  game: CasinoGameId;
  coins: number;
  bet: number;
  onChangeBet: (next: number) => void;
  disabled?: boolean;
  onRequestRescueCoins?: () => void;
  bonusMultiplier?: number;
}

const PRESET_BETS = [5, 10, 25, 50, 100] as const;

export function CoinBetSelector({
  game,
  coins,
  bet,
  onChangeBet,
  disabled = false,
  onRequestRescueCoins,
  bonusMultiplier = 1,
}: CoinBetSelectorProps) {
  const [showOdds, setShowOdds] = useState(false);

  const selectBet = (amount: number) => {
    if (disabled || coins <= 0) return;
    const clamped = Math.max(1, Math.min(coins, Math.floor(amount)));
    if (clamped !== bet) {
      casinoAudio.playBet();
      onChangeBet(clamped);
    }
  };

  const effectiveBet = coins > 0 ? Math.min(bet, coins) : 0;
  const probTable = getCasinoProbabilityTable(game, effectiveBet, bonusMultiplier);

  return (
    <div className="tw:rounded-xl tw:border tw:border-amber-500/30 tw:bg-black/35 tw:p-3.5">
      <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2">
        <div>
          <h3 className="tw:text-sm tw:font-bold tw:text-amber-200">
            1. Choisir votre mise en coins
          </h3>
          <p className="tw:text-xs tw:text-slate-300">
            Misez vos coins : une mise plus élevée augmente vos gains et vos chances d&apos;obtenir{" "}
            <strong className="tw:text-amber-300">{CASINO_EXCLUSIVE_CARDS[game].nom}</strong>.
          </p>
        </div>

        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
          <span className="tw:rounded-full tw:border tw:border-sky-400/40 tw:bg-sky-500/15 tw:px-3 tw:py-1 tw:text-xs tw:font-bold tw:text-sky-200 tw:tabular-nums">
            Solde : 🪙 {coins} coins
          </span>
          <span className="tw:rounded-full tw:border tw:border-amber-400/40 tw:bg-amber-500/15 tw:px-3 tw:py-1 tw:text-xs tw:font-bold tw:text-amber-200 tw:tabular-nums">
            Mise : {effectiveBet} coins
          </span>
        </div>
      </div>

      {coins <= 0 ? (
        <div className="tw:mt-3 tw:rounded-lg tw:border tw:border-dashed tw:border-amber-400/40 tw:bg-amber-500/10 tw:p-4 tw:text-center">
          <p className="tw:text-sm tw:font-semibold tw:text-amber-100">
            Vous n&apos;avez plus de coins à miser. Défaussez des doublons dans votre collection ou réclamez un bonus !
          </p>
          {onRequestRescueCoins && (
            <button
              type="button"
              onClick={onRequestRescueCoins}
              className="btn btn-primary tw:mt-2.5 tw:text-xs"
            >
              Réclamer +50 coins de secours
            </button>
          )}
        </div>
      ) : (
        <div className="tw:mt-3 tw:flex tw:flex-wrap tw:items-center tw:gap-2">
          {PRESET_BETS.map((preset) => {
            const isSelected = effectiveBet === preset;
            const unavailable = preset > coins;
            return (
              <button
                key={preset}
                type="button"
                disabled={disabled || unavailable}
                onClick={() => selectBet(preset)}
                className={`tw:rounded-lg tw:border tw:px-3 tw:py-1.5 tw:text-xs tw:font-extrabold tw:tabular-nums tw:transition-colors ${
                  isSelected
                    ? "tw:border-amber-300 tw:bg-amber-500 tw:text-slate-950"
                    : "tw:border-white/20 tw:bg-white/5 tw:text-slate-200 hover:tw:border-amber-400/60"
                } disabled:tw:cursor-not-allowed disabled:tw:opacity-40`}
              >
                🪙 {preset}
              </button>
            );
          })}

          <button
            type="button"
            disabled={disabled || coins <= 0}
            onClick={() => selectBet(coins)}
            className={`tw:rounded-lg tw:border tw:px-3 tw:py-1.5 tw:text-xs tw:font-extrabold tw:transition-colors ${
              effectiveBet === coins
                ? "tw:border-amber-300 tw:bg-amber-500 tw:text-slate-950"
                : "tw:border-amber-400/40 tw:bg-amber-500/15 tw:text-amber-200 hover:tw:bg-amber-500/25"
            } disabled:tw:cursor-not-allowed disabled:tw:opacity-40`}
          >
            Max ({coins})
          </button>

          <div className="tw:ml-auto tw:flex tw:items-center gap-2">
            <label htmlFor={`coin-bet-${game}`} className="tw:text-xs tw:text-slate-300">
              Personnalisé :
            </label>
            <input
              id={`coin-bet-${game}`}
              type="number"
              min={1}
              max={coins}
              disabled={disabled}
              value={effectiveBet}
              onChange={(e) => {
                const raw = Number(e.target.value);
                if (Number.isFinite(raw)) {
                  selectBet(raw);
                }
              }}
              className="form-input tw:w-24 tw:py-1 tw:text-xs tw:tabular-nums"
            />
          </div>
        </div>
      )}

      {/* Transparence des probabilités */}
      <div className="tw:mt-3 tw:border-t tw:border-white/10 tw:pt-2.5">
        <button
          type="button"
          onClick={() => setShowOdds((v) => !v)}
          className="tw:flex tw:w-full tw:items-center tw:justify-between tw:text-left tw:text-xs tw:font-semibold tw:text-sky-300 hover:tw:text-sky-200"
          aria-expanded={showOdds}
        >
          <span>Table des probabilités de cartes bonus (transparence)</span>
          <span>{showOdds ? "Masquer ▲" : "Afficher ▼"}</span>
        </button>

        {showOdds && (
          <div className="tw:mt-2 tw:grid tw:grid-cols-1 tw:gap-1.5 sm:tw:grid-cols-2">
            {probTable.map((row) => (
              <div
                key={row.label}
                className="tw:flex tw:items-center tw:justify-between tw:rounded-md tw:bg-white/5 tw:px-2.5 tw:py-1 tw:text-xs"
              >
                <span className="tw:truncate tw:font-medium" style={{ color: row.color }}>
                  {row.label}
                </span>
                <span className="tw:font-bold tw:text-white tw:tabular-nums">{row.chancePercent} %</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
