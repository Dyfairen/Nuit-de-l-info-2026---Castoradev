import { CATEGORIES, type Card } from "../data/types";
import { RARITIES } from "../data/rarities";
import CardVisual from "./CardVisual";

interface CardPreviewProps {
  card: Card;
  /** Version compacte (aperçus, grilles denses). */
  compact?: boolean;
  className?: string;
}

/** Aperçu compact d'une carte (vitrines, frises). La fiche complète est MuseumCard. */
export default function CardPreview({ card, compact = false, className = "" }: CardPreviewProps) {
  const rarity = RARITIES[card.rarete];

  return (
    <article
      className={`museum-card tw:relative tw:flex tw:flex-col tw:overflow-hidden ${compact ? "tw:p-4" : "tw:p-5"} ${className}`}
      style={{ borderColor: `${rarity.couleur}80`, boxShadow: `0 0 0 1px ${rarity.couleur}26, 0 18px 40px -18px ${rarity.couleur}66` }}
      aria-label={`${card.nom}, carte ${rarity.label}, ${card.annee}`}
    >
      <div className="tw:flex tw:items-center tw:justify-between tw:gap-2">
        <span className={`rarity-badge rarity-${card.rarete}`}>{rarity.label}</span>
        <span className="tw:text-xs tw:font-semibold tw:tabular-nums tw:text-[var(--color-museum-muted)]">
          {card.annee}
        </span>
      </div>

      <div
        className={`tw:relative tw:my-4 tw:flex tw:items-center tw:justify-center tw:overflow-hidden tw:rounded-xl tw:bg-[var(--color-museum-bg)] ${compact ? "tw:h-24" : "tw:h-32"}`}
        style={{ backgroundImage: `radial-gradient(circle at 50% 40%, ${rarity.couleur}33, transparent 70%)` }}
      >
        <CardVisual
          card={card}
          imgClassName="tw:h-full tw:w-full tw:object-cover"
          emojiClassName={compact ? "tw:text-4xl" : "tw:text-5xl"}
        />
      </div>

      <h3 className={`tw:font-bold tw:text-white ${compact ? "tw:text-sm" : "tw:text-base"}`}>{card.nom}</h3>
      <p className="tw:mt-1 tw:text-xs tw:font-medium tw:uppercase tw:tracking-wide tw:text-[var(--color-museum-accent-light)]">
        {CATEGORIES[card.categorie]}
        {card.prospective && <span className="tw:ml-2 tw:text-[var(--color-museum-muted)]">· Prospective</span>}
      </p>
      {!compact && (
        <p className="tw:mt-2 tw:text-sm tw:leading-relaxed tw:text-[var(--color-museum-muted)]">{card.description}</p>
      )}
    </article>
  );
}
