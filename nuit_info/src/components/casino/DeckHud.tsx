import { useCallback, useRef, useState } from "react";
import { ALL_CASINO_UNIQUE_CARDS, CARDS } from "../../data/cards";
import { RARITIES, RARITY_IDS, type RarityId } from "../../data/rarities";
import { CATEGORIES, type Card } from "../../data/types";
import { totalCardsInCollection } from "../../utils/casinoRewards";
import { useModalFocus } from "../../utils/useModalFocus";
import { CardSvgIllustration, CollectibleCard } from "./CardArtwork";

interface DeckHudProps {
  collection: Record<string, number>;
  onResetOrClaimPack?: () => void;
}

export function DeckHud({ collection, onResetOrClaimPack }: DeckHudProps) {
  const [expanded, setExpanded] = useState(false);
  const [rarityFilter, setRarityFilter] = useState<RarityId | "all">("all");
  const [inspectedCard, setInspectedCard] = useState<Card | null>(null);
  const inspectModalRef = useRef<HTMLDivElement>(null);
  const closeInspectModal = useCallback(() => setInspectedCard(null), []);
  useModalFocus(Boolean(inspectedCard), inspectModalRef, closeInspectModal);

  const ownedCards = CARDS.filter((c) => (collection[c.id] ?? 0) > 0)
    .filter((c) => rarityFilter === "all" || c.rarete === rarityFilter)
    .sort((a, b) => RARITIES[b.rarete].ordre - RARITIES[a.rarete].ordre);

  const totalCount = totalCardsInCollection(collection);
  const uniqueOwned = Object.values(collection).filter((n) => n > 0).length;
  const exclusiveOwnedCount = ALL_CASINO_UNIQUE_CARDS.filter((t) => (collection[t.card.id] ?? 0) > 0).length;

  return (
    <aside
      aria-label="Inventaire et deck de cartes"
      className="tw:pointer-events-auto tw:w-full tw:rounded-2xl tw:border tw:border-amber-500/35 tw:bg-slate-950/88 tw:shadow-2xl tw:backdrop-blur-md"
    >
      {/* Barre compacte toujours visible */}
      <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3 tw:px-4 tw:py-2.5">
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-3">
          <span className="tw:inline-flex tw:items-center tw:gap-2 tw:text-sm tw:font-extrabold tw:text-amber-300">
            <span aria-hidden="true">🃏</span>
            Mon Deck ({totalCount} cartes · {uniqueOwned} modèles)
          </span>

          <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-1.5">
            {ALL_CASINO_UNIQUE_CARDS.slice(0, 6).map(({ card: ex, minBet }) => {
              const hasIt = (collection[ex.id] ?? 0) > 0;
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => setInspectedCard(ex)}
                  title={`${ex.nom} · Palier ${minBet}+ coins (${hasIt ? "Obtenue" : "Non débloquée"})`}
                  className={`tw:inline-flex tw:items-center tw:gap-1 tw:rounded-full tw:border tw:px-2 tw:py-0.5 tw:text-[11px] tw:font-bold tw:transition-colors ${
                    hasIt
                      ? "tw:border-amber-400 tw:bg-amber-500/20 tw:text-amber-200"
                      : "tw:border-slate-700 tw:bg-slate-900/70 tw:text-slate-400 hover:tw:border-slate-500"
                  }`}
                >
                  <span>{hasIt ? "★" : "☆"}</span>
                  <span className="tw:hidden xl:tw:inline tw:max-w-[7rem] tw:truncate">{ex.nom}</span>
                </button>
              );
            })}
            <span className="tw:text-[11px] tw:font-semibold tw:text-amber-200/90">
              ({exclusiveOwnedCount}/{ALL_CASINO_UNIQUE_CARDS.length} uniques légendaires)
            </span>
          </div>
        </div>

        <div className="tw:flex tw:items-center tw:gap-2">
          {totalCount === 0 && onResetOrClaimPack && (
            <button type="button" onClick={onResetOrClaimPack} className="btn btn-primary tw:min-h-8 tw:px-3 tw:py-1 tw:text-xs">
              Pack de secours (6 cartes)
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="btn btn-secondary tw:min-h-9 tw:px-3 tw:py-1.5 tw:text-xs"
          >
            {expanded ? "Réduire le Deck ▼" : "Ouvrir le Deck ▲"}
          </button>
        </div>
      </div>

      {/* Aperçu rapide horizontal en mode replié */}
      {!expanded && ownedCards.length > 0 && (
        <div className="tw:flex tw:gap-2 tw:overflow-x-auto tw:border-t tw:border-white/10 tw:px-4 tw:py-2">
          {ownedCards.slice(0, 10).map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => setInspectedCard(card)}
              className="tw:flex tw:shrink-0 tw:items-center tw:gap-2 tw:rounded-lg tw:border tw:border-white/10 tw:bg-white/5 tw:px-2.5 tw:py-1.5 tw:text-left hover:tw:border-amber-400/50"
            >
              <CardSvgIllustration card={card} className="tw:h-7 tw:w-7" />
              <div>
                <p className="tw:max-w-[8.5rem] tw:truncate tw:text-xs tw:font-bold tw:text-white">{card.nom}</p>
                <p className="tw:text-[10px] tw:font-semibold" style={{ color: RARITIES[card.rarete].couleur }}>
                  {RARITIES[card.rarete].label} · ×{collection[card.id]}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Vue étendue filtrable par rareté */}
      {expanded && (
        <div className="tw:border-t tw:border-white/10 tw:p-4">
          <div className="tw:mb-3 tw:rounded-xl tw:border tw:border-amber-400/25 tw:bg-black/30 tw:p-2.5">
            <p className="tw:text-[11px] tw:font-bold tw:uppercase tw:tracking-wider tw:text-amber-300">
              Collection des {ALL_CASINO_UNIQUE_CARDS.length} Cartes Uniques Légendaires du Casino ({exclusiveOwnedCount}/{ALL_CASINO_UNIQUE_CARDS.length})
            </p>
            <div className="tw:mt-2 tw:grid tw:grid-cols-1 tw:gap-1.5 sm:tw:grid-cols-2 lg:tw:grid-cols-4">
              {ALL_CASINO_UNIQUE_CARDS.map(({ card: ex, minBet, game }) => {
                const hasIt = (collection[ex.id] ?? 0) > 0;
                const gameLabel = game === "slot" ? "Machine" : game === "blackjack" ? "Blackjack" : "Roulette";
                return (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => setInspectedCard(ex)}
                    className={`tw:flex tw:items-center tw:justify-between tw:gap-2 tw:rounded-lg tw:border tw:px-2.5 tw:py-1.5 tw:text-left tw:text-xs ${
                      hasIt
                        ? "tw:border-amber-400/50 tw:bg-amber-500/15 tw:text-amber-100"
                        : "tw:border-white/10 tw:bg-white/5 tw:text-slate-400 hover:tw:border-white/25"
                    }`}
                  >
                    <span className="tw:truncate tw:font-semibold">
                      {hasIt ? "★" : "☆"} {ex.nom}
                    </span>
                    <span className="tw:shrink-0 tw:text-[10px] tw:font-bold tw:text-amber-300">
                      {gameLabel} · {minBet}+🪙
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="tw:mb-3 tw:flex tw:flex-wrap tw:items-center tw:gap-1.5">
            <button
              type="button"
              onClick={() => setRarityFilter("all")}
              className={`tw:rounded-full tw:px-3 tw:py-1 tw:text-xs tw:font-bold ${
                rarityFilter === "all"
                  ? "tw:bg-amber-500 tw:text-slate-950"
                  : "tw:bg-white/10 tw:text-slate-300 hover:tw:bg-white/15"
              }`}
            >
              Toutes
            </button>
            {RARITY_IDS.map((rid) => (
              <button
                key={rid}
                type="button"
                onClick={() => setRarityFilter(rid)}
                className={`tw:rounded-full tw:px-3 tw:py-1 tw:text-xs tw:font-bold ${
                  rarityFilter === rid
                    ? "tw:bg-amber-500 tw:text-slate-950"
                    : "tw:bg-white/10 tw:text-slate-300 hover:tw:bg-white/15"
                }`}
              >
                {RARITIES[rid].label}
              </button>
            ))}
          </div>

          {ownedCards.length === 0 ? (
            <p className="tw:py-4 tw:text-center tw:text-sm tw:text-slate-400">
              Aucune carte dans cette catégorie pour le moment.
            </p>
          ) : (
            <div className="tw:grid tw:max-h-64 tw:grid-cols-2 tw:gap-2.5 tw:overflow-y-auto tw:pr-1 sm:tw:grid-cols-3 lg:tw:grid-cols-5">
              {ownedCards.map((card) => (
                <CollectibleCard
                  key={card.id}
                  card={card}
                  copies={collection[card.id]}
                  compact
                  onClick={() => setInspectedCard(card)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modale d'inspection de carte */}
      {inspectedCard && (
        <div
          className="tw:fixed tw:inset-0 tw:z-50 tw:flex tw:items-center tw:justify-center tw:bg-black/75 tw:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Détails de la carte ${inspectedCard.nom}`}
          onClick={() => setInspectedCard(null)}
        >
          <div
            ref={inspectModalRef}
            tabIndex={-1}
            className="museum-panel tw:w-full tw:max-w-md tw:border-amber-400/40 tw:p-6 tw:focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="tw:flex tw:items-start tw:justify-between tw:gap-4">
              <div className="tw:flex tw:items-center tw:gap-3">
                <CardSvgIllustration card={inspectedCard} className="tw:h-16 tw:w-16" />
                <div>
                  <span className={`rarity-badge rarity-${inspectedCard.rarete}`}>
                    {RARITIES[inspectedCard.rarete].label}
                  </span>
                  <h4 className="tw:mt-1.5 tw:text-lg tw:font-extrabold tw:text-white">{inspectedCard.nom}</h4>
                  <p className="tw:text-xs tw:text-slate-400">
                    {CATEGORIES[inspectedCard.categorie]} · {inspectedCard.annee}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedCard(null)}
                className="btn btn-ghost tw:min-h-9 tw:px-2.5"
                aria-label="Fermer"
              >
                ✕
              </button>
            </div>

            <p className="tw:mt-4 tw:text-sm tw:leading-relaxed tw:text-slate-200">{inspectedCard.description}</p>

            <div className="tw:mt-4 tw:grid tw:grid-cols-3 tw:gap-2 tw:rounded-xl tw:bg-black/35 tw:p-3 tw:text-center">
              <div>
                <p className="tw:text-[11px] tw:text-slate-400">Impact</p>
                <p className="tw:text-sm tw:font-bold tw:text-white">{inspectedCard.statistiques.impact}</p>
              </div>
              <div>
                <p className="tw:text-[11px] tw:text-slate-400">Innovation</p>
                <p className="tw:text-sm tw:font-bold tw:text-white">{inspectedCard.statistiques.innovation}</p>
              </div>
              <div>
                <p className="tw:text-[11px] tw:text-slate-400">Portée</p>
                <p className="tw:text-sm tw:font-bold tw:text-white">{inspectedCard.statistiques.portee}</p>
              </div>
            </div>

            <div className="tw:mt-4 tw:flex tw:items-center tw:justify-between tw:text-xs">
              <span className="tw:text-slate-400">
                Exemplaires possédés : <strong className="tw:text-white">{collection[inspectedCard.id] ?? 0}</strong>
              </span>
              <span className="tw:font-bold tw:text-amber-300">
                Puissance de mise : {inspectedCard.valeurCoinsDefausse} ★
              </span>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
