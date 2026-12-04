import type { Card } from "../../data/types";
import { CATEGORIES } from "../../data/types";
import { RARITIES } from "../../data/rarities";

interface CardSvgIllustrationProps {
  card: Card;
  className?: string;
}

/**
 * Illustration SVG vectorielle dédiée aux cartes du casino & du musée.
 * Zéro dépendance externe pour un chargement instantané et sobre.
 */
export function CardSvgIllustration({ card, className = "tw:h-12 tw:w-12" }: CardSvgIllustrationProps) {
  const accent = RARITIES[card.rarete].couleur;

  if (card.id === "N1-NUM-0004") {
    return (
      <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="goldCrown" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="50%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="32" r="28" fill="rgba(245,158,11,0.16)" stroke="#fbbf24" strokeWidth="2" />
        <path
          d="M12 44L16 20L26 30L32 14L38 30L48 20L52 44H12Z"
          fill="url(#goldCrown)"
          stroke="#fef3c7"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <rect x="13" y="45" width="38" height="5" rx="2.5" fill="#f59e0b" stroke="#fef3c7" strokeWidth="1.2" />
        <circle cx="32" cy="12" r="2.5" fill="#fef08a" />
        <circle cx="16" cy="18" r="2" fill="#fef08a" />
        <circle cx="48" cy="18" r="2" fill="#fef08a" />
      </svg>
    );
  }

  if (card.id === "N2-NUM-0001") {
    return (
      <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
        <rect x="12" y="8" width="40" height="48" rx="6" fill="#0f172a" stroke="#a855f7" strokeWidth="2.2" />
        <rect x="16" y="12" width="32" height="40" rx="4" fill="#1e1b4b" stroke="rgba(248,113,113,0.45)" strokeWidth="1" />
        <path
          d="M32 20C28 26 22 29 22 35C22 39 25.5 41.5 29 40.5C28.5 43 27 45 25 46H39C37 45 35.5 43 35 40.5C38.5 41.5 42 39 42 35C42 29 36 26 32 20Z"
          fill="#f87171"
          stroke="#fef2f2"
          strokeWidth="1.4"
        />
        <text x="19" y="21" fill="#f8fafc" fontSize="8" fontWeight="800" fontFamily="sans-serif">
          A
        </text>
      </svg>
    );
  }

  if (card.id === "N1-SCI-0032") {
    return (
      <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="26" fill="#064e3b" stroke="#fbbf24" strokeWidth="2.5" />
        <circle cx="32" cy="32" r="20" stroke="#34d399" strokeWidth="1.5" strokeDasharray="4 3" />
        <circle cx="32" cy="32" r="10" fill="#022c22" stroke="#fbbf24" strokeWidth="1.5" />
        <text
          x="32"
          y="36"
          textAnchor="middle"
          fill="#6ee7b7"
          fontSize="12"
          fontWeight="800"
          fontFamily="sans-serif"
        >
          00
        </text>
        <circle cx="32" cy="10" r="3" fill="#f8fafc" />
      </svg>
    );
  }

  switch (card.categorie) {
    case "espace":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="26" fill="rgba(56,189,248,0.12)" stroke={accent} strokeWidth="2" />
          <path
            d="M32 13C39 20 41 29 39 39L32 43L25 39C23 29 25 20 32 13Z"
            fill="#e2e8f0"
            stroke={accent}
            strokeWidth="1.8"
          />
          <circle cx="32" cy="27" r="4" fill="#38bdf8" />
          <path d="M25 35L18 42L24 42L27 39M39 35L46 42L40 42L37 39" fill={accent} />
          <path d="M29 44L32 52L35 44" fill="#fbbf24" />
        </svg>
      );
    case "science":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="26" fill="rgba(168,85,247,0.12)" stroke={accent} strokeWidth="2" />
          <ellipse cx="32" cy="32" rx="20" ry="8" transform="rotate(30 32 32)" stroke={accent} strokeWidth="1.8" />
          <ellipse cx="32" cy="32" rx="20" ry="8" transform="rotate(-30 32 32)" stroke="#38bdf8" strokeWidth="1.8" />
          <ellipse cx="32" cy="32" rx="20" ry="8" transform="rotate(90 32 32)" stroke="#f59e0b" strokeWidth="1.4" />
          <circle cx="32" cy="32" r="4.5" fill="#fef08a" />
        </svg>
      );
    case "numerique":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="14" y="14" width="36" height="36" rx="8" fill="rgba(59,130,246,0.14)" stroke={accent} strokeWidth="2" />
          <rect x="22" y="22" width="20" height="20" rx="3" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.8" />
          <path d="M27 27H37V37H27Z" fill={accent} opacity="0.7" />
          <path d="M24 10V14M32 10V14M40 10V14M24 50V54M32 50V54M40 50V54M10 24H14M10 32H14M10 40H14M50 24H54M50 32H54M50 40H54" stroke={accent} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "sante":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="26" fill="rgba(52,211,153,0.12)" stroke={accent} strokeWidth="2" />
          <path d="M22 16C22 24 42 24 42 32C42 40 22 40 22 48" stroke="#34d399" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M42 16C42 24 22 24 22 32C22 40 42 40 42 48" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M25 22H39M25 32H39M25 42H39" stroke="#e2e8f0" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case "ecologie":
    case "alimentation":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="26" fill="rgba(52,211,153,0.12)" stroke={accent} strokeWidth="2" />
          <path
            d="M46 18C30 18 20 26 20 40C20 42 21 44 22 45C36 45 46 35 46 18Z"
            fill="rgba(52,211,153,0.35)"
            stroke="#34d399"
            strokeWidth="2"
          />
          <path d="M20 45C27 37 35 30 44 22" stroke="#fef08a" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "europe":
    case "societe":
    case "defense":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="26" fill="rgba(245,158,11,0.12)" stroke={accent} strokeWidth="2" />
          <path d="M16 46H48M20 42V26M28 42V26M36 42V26M44 42V26M16 26L32 16L48 26H16Z" stroke={accent} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case "energie":
    case "mobilite":
    case "inventeurs":
    case "hasards":
    default:
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="26" fill="rgba(245,158,11,0.14)" stroke={accent} strokeWidth="2" />
          <path
            d="M32 14L36.8 24.4L48 25.9L39.8 33.8L41.8 45L32 39.6L22.2 45L24.2 33.8L16 25.9L27.2 24.4L32 14Z"
            fill={accent}
            stroke="#fef3c7"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

interface CollectibleCardProps {
  card: Card;
  copies?: number;
  selectedCount?: number;
  compact?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  badgeLabel?: string;
}

/**
 * Carte collectionnable stylisée (rareté, illustration SVG, valeur de mise/défausse).
 */
export function CollectibleCard({
  card,
  copies,
  selectedCount = 0,
  compact = false,
  onClick,
  disabled = false,
  badgeLabel,
}: CollectibleCardProps) {
  const rarity = RARITIES[card.rarete];
  const isSelected = selectedCount > 0;

  const content = (
    <div
      className={`tw:relative tw:flex tw:flex-col tw:justify-between tw:rounded-xl tw:border tw:text-left tw:transition-all ${
        compact ? "tw:p-2.5 tw:gap-1.5" : "tw:p-3.5 tw:gap-2.5"
      } ${
        isSelected
          ? "tw:border-amber-400 tw:bg-amber-500/15 tw:ring-2 tw:ring-amber-400/70 tw:shadow-[0_0_20px_rgba(245,158,11,0.28)]"
          : "tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-surface)]/95 hover:tw:border-amber-400/50"
      } ${disabled ? "tw:opacity-45 tw:cursor-not-allowed" : onClick ? "tw:cursor-pointer" : ""}`}
      style={{
        boxShadow: isSelected ? undefined : `inset 0 1px 0 ${rarity.couleur}33`,
      }}
    >
      {/* En-tête rareté & exemplaires */}
      <div className="tw:flex tw:items-center tw:justify-between tw:gap-1.5">
        <span className={`rarity-badge rarity-${card.rarete} ${compact ? "tw:text-[10px] tw:px-1.5 tw:py-0.5" : ""}`}>
          {rarity.label}
        </span>
        {typeof copies === "number" && (
          <span className="tw:rounded-md tw:bg-black/40 tw:px-1.5 tw:py-0.5 tw:text-[11px] tw:font-bold tw:text-amber-200 tw:tabular-nums">
            {selectedCount > 0 ? `${selectedCount}/${copies}` : `×${copies}`}
          </span>
        )}
      </div>

      {/* Badge exclusif si applicable */}
      {(card.casinoExclusive || badgeLabel) && (
        <span className="tw:inline-flex tw:w-fit tw:items-center tw:gap-1 tw:rounded-full tw:border tw:border-amber-400/50 tw:bg-amber-500/20 tw:px-2 tw:py-0.5 tw:text-[10px] tw:font-bold tw:uppercase tw:tracking-wider tw:text-amber-200">
          ★ {badgeLabel ?? "Unique Casino"}
        </span>
      )}

      {/* Visuel SVG + nom */}
      <div className="tw:flex tw:items-center tw:gap-2.5">
        <div className="tw:shrink-0 tw:rounded-lg tw:bg-black/35 tw:p-1.5 tw:border tw:border-white/10">
          <CardSvgIllustration card={card} className={compact ? "tw:h-9 tw:w-9" : "tw:h-12 tw:w-12"} />
        </div>
        <div className="tw:min-w-0 tw:flex-1">
          <p className={`tw:font-bold tw:text-white tw:leading-tight ${compact ? "tw:text-xs tw:line-clamp-2" : "tw:text-sm"}`}>
            {card.nom}
          </p>
          <p className="tw:mt-0.5 tw:text-[11px] tw:text-[var(--color-museum-muted)]">
            {CATEGORIES[card.categorie]} · {card.annee}
          </p>
        </div>
      </div>

      {!compact && (
        <p className="tw:text-xs tw:leading-relaxed tw:text-slate-300 tw:line-clamp-2">{card.description}</p>
      )}

      {/* Pied de carte : valeur de mise */}
      <div className="tw:flex tw:items-center tw:justify-between tw:border-t tw:border-white/10 tw:pt-1.5 tw:text-[11px]">
        <span className="tw:text-[var(--color-museum-muted)]">Puissance de mise</span>
        <span className="tw:font-extrabold tw:text-amber-300 tw:tabular-nums">{card.valeurPointsDefausse} ★</span>
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className="tw:w-full tw:bg-transparent tw:p-0 tw:border-0 tw:text-left focus-visible:tw:outline-none"
      >
        {content}
      </button>
    );
  }

  return content;
}
