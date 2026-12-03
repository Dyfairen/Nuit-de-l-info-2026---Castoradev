import { CARDS } from "../data/cards";
import { RARITIES, type RarityId } from "../data/rarities";
import { CATEGORIES, type Card } from "../data/types";

interface MuseumCardProps {
  card: Card;
  /** Indique si la carte vient d'être découverte pour la première fois. */
  isNew?: boolean;
  /** Nombre d'exemplaires total possédés après obtention. */
  copies?: number;
  /** Active l'animation d'apparition lors de la révélation. */
  animateReveal?: boolean;
}

const RARITY_CARD_FRAMES: Record<
  RarityId,
  {
    borderClass: string;
    glowStyle: string;
    artGradient: string;
    barColor: string;
  }
> = {
  commune: {
    borderClass: "tw:border-slate-400/50",
    glowStyle: "0 14px 36px -12px rgba(156, 163, 175, 0.3)",
    artGradient: "tw:from-slate-800/90 tw:via-slate-900/95 tw:to-[var(--color-museum-bg)]",
    barColor: "tw:bg-slate-400",
  },
  rare: {
    borderClass: "tw:border-blue-400/65",
    glowStyle: "0 18px 42px -12px rgba(59, 130, 246, 0.4)",
    artGradient: "tw:from-blue-950/90 tw:via-slate-900/95 tw:to-[var(--color-museum-bg)]",
    barColor: "tw:bg-blue-400",
  },
  epique: {
    borderClass: "tw:border-purple-400/70",
    glowStyle: "0 18px 46px -10px rgba(168, 85, 247, 0.45)",
    artGradient: "tw:from-purple-950/90 tw:via-slate-900/95 tw:to-[var(--color-museum-bg)]",
    barColor: "tw:bg-purple-400",
  },
  legendaire: {
    borderClass: "tw:border-amber-400/80",
    glowStyle: "0 20px 52px -10px rgba(245, 158, 11, 0.5)",
    artGradient: "tw:from-amber-950/85 tw:via-slate-900/95 tw:to-[var(--color-museum-bg)]",
    barColor: "tw:bg-amber-400",
  },
  futur: {
    borderClass: "tw:border-rose-400/85",
    glowStyle: "0 22px 58px -8px rgba(239, 68, 68, 0.55)",
    artGradient: "tw:from-rose-950/90 tw:via-slate-900/95 tw:to-[var(--color-museum-bg)]",
    barColor: "tw:bg-rose-400",
  },
};

const STAT_LABELS: { key: keyof Card["statistiques"]; label: string }[] = [
  { key: "impact", label: "Impact" },
  { key: "innovation", label: "Innovation" },
  { key: "portee", label: "Portée" },
];

export default function MuseumCard({
  card,
  isNew,
  copies,
  animateReveal = false,
}: MuseumCardProps) {
  const rarity = RARITIES[card.rarete];
  const frame = RARITY_CARD_FRAMES[card.rarete];
  const catalogIndex = CARDS.findIndex((item) => item.id === card.id) + 1;
  const archiveCode = `#${String(catalogIndex).padStart(2, "0")}/${CARDS.length}`;

  return (
    <article
      aria-label={`Carte ${card.nom}, rareté ${rarity.label}`}
      style={{ boxShadow: frame.glowStyle }}
      className={`tw:relative tw:mx-auto tw:w-full tw:max-w-sm tw:overflow-hidden tw:rounded-2xl tw:border-2 tw:bg-[var(--color-museum-surface)] tw:p-4 sm:tw:p-5 ${frame.borderClass} ${
        animateReveal ? "wikimaster-card-reveal" : ""
      }`}
    >
      {/* En-tête type fiche Wikimaster */}
      <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2">
        <span className={`rarity-badge rarity-${card.rarete}`}>{rarity.label}</span>
        <div className="tw:flex tw:items-center tw:gap-1.5">
          <span className="tw:rounded-md tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/80 tw:px-2 tw:py-0.5 tw:text-xs tw:font-bold tw:text-[var(--color-museum-accent-light)] tw:tabular-nums">
            {card.annee}
          </span>
          <span className="tw:rounded-md tw:bg-[var(--color-museum-elevated)] tw:px-2 tw:py-0.5 tw:text-[11px] tw:font-semibold tw:text-[var(--color-museum-muted)] tw:tabular-nums">
            {archiveCode}
          </span>
        </div>
      </div>

      {/* Statut Nouvelle / Doublon */}
      {(isNew !== undefined || copies !== undefined) && (
        <div className="tw:mt-3 tw:flex tw:flex-wrap tw:items-center tw:gap-2">
          {isNew === true && (
            <span className="tw:inline-flex tw:items-center tw:gap-1.5 tw:rounded-full tw:border tw:border-[var(--color-museum-emerald)]/50 tw:bg-[var(--color-museum-emerald)]/15 tw:px-3 tw:py-1 tw:text-xs tw:font-bold tw:text-[var(--color-museum-emerald)]">
              <span aria-hidden="true">✦</span>
              Nouvelle carte !
            </span>
          )}
          {isNew === false && (
            <span className="tw:inline-flex tw:items-center tw:gap-1.5 tw:rounded-full tw:border tw:border-amber-400/45 tw:bg-amber-400/15 tw:px-3 tw:py-1 tw:text-xs tw:font-bold tw:text-amber-300">
              Doublon · {copies ?? 2} exemplaires
            </span>
          )}
          {card.prospective && (
            <span className="tw:inline-flex tw:items-center tw:rounded-full tw:border tw:border-[var(--color-museum-accent-light)]/40 tw:bg-[var(--color-museum-accent)]/20 tw:px-2.5 tw:py-1 tw:text-[11px] tw:font-semibold tw:text-[var(--color-museum-accent-light)]">
              Prospectif (fiction)
            </span>
          )}
        </div>
      )}

      {/* Cadre d'illustration encyclopédique */}
      <div
        className={`tw:relative tw:mt-3 tw:flex tw:h-40 tw:flex-col tw:items-center tw:justify-center tw:overflow-hidden tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-gradient-to-br ${frame.artGradient}`}
      >
        <div
          className="tw:pointer-events-none tw:absolute tw:inset-0 tw:opacity-25"
          style={{
            backgroundImage: `radial-gradient(circle at 50% 45%, ${rarity.couleur}, transparent 68%)`,
          }}
          aria-hidden="true"
        />
        <span
          className="tw:relative tw:text-6xl tw:drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)] sm:tw:text-7xl"
          role="img"
          aria-label={card.nom}
        >
          {card.illustration}
        </span>
        <span className="tw:relative tw:mt-2 tw:rounded-full tw:border tw:border-white/10 tw:bg-black/35 tw:px-2.5 tw:py-0.5 tw:text-[11px] tw:font-semibold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-muted)]">
          {CATEGORIES[card.categorie]}
        </span>
      </div>

      {/* Titre et notice historique */}
      <div className="tw:mt-4">
        <h3 className="tw:text-lg tw:font-extrabold tw:text-white">{card.nom}</h3>
        <p className="tw:mt-1.5 tw:text-sm tw:leading-relaxed tw:text-[var(--color-museum-muted)]">
          {card.description}
        </p>
      </div>

      {/* Statistiques de la carte */}
      <dl className="tw:mt-4 tw:space-y-2 tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/70 tw:p-3">
        {STAT_LABELS.map(({ key, label }) => {
          const value = card.statistiques[key];
          return (
            <div key={key} className="tw:space-y-1">
              <div className="tw:flex tw:items-center tw:justify-between tw:text-xs">
                <dt className="tw:font-semibold tw:text-[var(--color-museum-muted)]">{label}</dt>
                <dd className="tw:font-bold tw:text-white tw:tabular-nums">{value} / 100</dd>
              </div>
              <div
                className="tw:h-1.5 tw:w-full tw:overflow-hidden tw:rounded-full tw:bg-[var(--color-museum-elevated)]"
                aria-hidden="true"
              >
                <div
                  className={`tw:h-full tw:rounded-full ${frame.barColor}`}
                  style={{ width: `${value}%` }}
                />
              </div>
            </div>
          );
        })}
      </dl>

      {/* Pied de carte : valeur de défausse */}
      <div className="tw:mt-3 tw:flex tw:items-center tw:justify-between tw:border-t tw:border-[var(--color-museum-border)] tw:pt-3 tw:text-xs">
        <span className="tw:text-[var(--color-museum-muted)]">Valeur de défausse</span>
        <span className="tw:font-bold tw:text-[var(--color-museum-accent-light)] tw:tabular-nums">
          +{card.valeurPointsDefausse} pts
        </span>
      </div>
    </article>
  );
}
