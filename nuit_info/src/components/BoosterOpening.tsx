// Ouverture d'un booster façon cartes à collectionner :
// 1. un sachet scellé Owl flotte → clic : il se déchire (le haut s'arrache en zigzag) ;
// 2. les cartes sortent du sachet, face cachée, en pile ;
// 3. chaque clic retourne la carte du dessus (flip 3D), le clic suivant l'envoie dans la rangée.
// Les cartes sont triées de la moins rare à la plus rare : la meilleure arrive en dernier.
// Le tirage est déjà enregistré côté serveur avant l'animation : elle est purement visuelle.

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { RARITIES } from "../data/rarities";
import { CATEGORIES } from "../data/types";
import type { GachaPulledCardEntry } from "../lib/gacha";
import { casinoAudio } from "../utils/casinoAudio";
import CardVisual from "./CardVisual";
import OwlLogo from "./OwlLogo";

type Stage = "sealed" | "tearing" | "dealing" | "cards" | "done";

interface BoosterOpeningProps {
  entries: readonly GachaPulledCardEntry[];
  /** Appelé quand toutes les cartes ont été révélées (ou si l'on passe l'animation). */
  onComplete: () => void;
}

const TEAR_MS = 650;
const DEAL_MS = 750;
const CARD_LEAVE_MS = 340;

/** Ligne de déchirure en zigzag (les deux morceaux du sachet sont complémentaires). */
const TEETH = 14;
const TOP_PIECE_CLIP = (() => {
  const pts = ["0% 0%", "100% 0%"];
  for (let i = TEETH; i >= 0; i--) pts.push(`${(i / TEETH) * 100}% ${i % 2 === 0 ? 100 : 70}%`);
  return `polygon(${pts.join(", ")})`;
})();
const BOTTOM_PIECE_CLIP = (() => {
  // Le morceau du bas commence à 14 % du sachet ; la déchirure va de 14 % à 20 % (soit 0 % à ~7 % de sa hauteur).
  const pts: string[] = [];
  for (let i = 0; i <= TEETH; i++) pts.push(`${(i / TEETH) * 100}% ${i % 2 === 0 ? 6.98 : 0}%`);
  pts.push("100% 100%", "0% 100%");
  return `polygon(${pts.join(", ")})`;
})();

export default function BoosterOpening({ entries, onComplete }: BoosterOpeningProps) {
  // De la moins rare à la plus rare (tri stable) : suspense jusqu'à la dernière carte.
  const ordered = useMemo(
    () =>
      entries
        .map((entry, idx) => ({ entry, idx }))
        .sort((a, b) => RARITIES[a.entry.card.rarete].ordre - RARITIES[b.entry.card.rarete].ordre || a.idx - b.idx)
        .map(({ entry }) => entry),
    [entries],
  );
  const best = ordered[ordered.length - 1];
  const bestColor = best ? RARITIES[best.card.rarete].couleur : "#38bdf8";

  const [stage, setStage] = useState<Stage>("sealed");
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const timersRef = useRef<number[]>([]);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  const later = (fn: () => void, ms: number) => {
    timersRef.current.push(window.setTimeout(fn, ms));
  };

  const total = ordered.length;
  const current = ordered[index];
  const busy = stage === "tearing" || stage === "dealing" || stage === "done" || leaving;

  const handleClick = () => {
    if (busy) return;

    if (stage === "sealed") {
      setStage("tearing");
      casinoAudio.playTear();
      later(() => {
        setStage("dealing");
        casinoAudio.playCardSlide();
      }, TEAR_MS);
      later(() => setStage("cards"), TEAR_MS + DEAL_MS);
      return;
    }

    if (stage !== "cards" || !current) return;

    if (!flipped) {
      setFlipped(true);
      const rarity = RARITIES[current.card.rarete];
      casinoAudio.playCardFlip(rarity.ordre);
      setAnnouncement(
        `Carte ${index + 1} sur ${total} : ${current.card.nom}, ${rarity.label}${current.isNew ? ", nouvelle carte" : ", doublon"}.`,
      );
      return;
    }

    setLeaving(true);
    later(() => {
      if (index + 1 >= total) {
        setStage("done");
        later(() => onCompleteRef.current(), 250);
      } else {
        setIndex((i) => i + 1);
        setFlipped(false);
        casinoAudio.playCardSlide();
      }
      setLeaving(false);
    }, CARD_LEAVE_MS);
  };

  const instruction =
    stage === "sealed"
      ? "Clique sur le booster pour le déchirer"
      : stage === "tearing" || stage === "dealing"
        ? "Ouverture…"
        : stage === "done"
          ? "Booster terminé !"
          : !flipped
            ? `Clique pour retourner la carte ${index + 1} / ${total}`
            : index + 1 >= total
              ? "Clique pour terminer"
              : "Clique pour la carte suivante";

  const revealed = ordered.slice(0, stage === "done" ? total : index + (leaving ? 1 : 0));
  const showPack = stage === "sealed" || stage === "tearing" || stage === "dealing";
  const showStack = stage === "dealing" || stage === "cards" || stage === "done";

  return (
    <div className="tw:flex tw:flex-col tw:items-center tw:gap-4">
      <div className="tw:sr-only" aria-live="polite">
        {announcement}
      </div>

      <button
        type="button"
        onClick={handleClick}
        aria-label={instruction}
        aria-disabled={busy}
        className="booster-stage"
        data-henri-ignore
        style={{ "--booster-glow": bestColor } as CSSProperties}
      >
        {/* Pile de cartes (derrière le sachet pendant qu'elles en sortent) */}
        {showStack && (
          <div className={`booster-stack ${stage === "dealing" ? "is-rising" : ""}`} aria-hidden="true">
            {ordered
              .map((entry, i) => ({ entry, i }))
              .filter(({ i }) => i >= index)
              .reverse()
              .map(({ entry, i }) => {
                const depth = i - index;
                const isTop = depth === 0;
                const rarity = RARITIES[entry.card.rarete];
                const auraClass = isTop && !flipped && stage === "cards" && rarity.ordre >= 4 ? "has-aura" : "";
                const trembleClass = isTop && !flipped && stage === "cards" && rarity.ordre >= 5 ? "is-trembling" : "";
                return (
                  <div
                    key={`${entry.card.id}-${i}`}
                    className={`booster-card ${isTop && flipped ? "is-flipped" : ""} ${isTop && leaving ? "is-leaving" : ""} ${auraClass} ${trembleClass}`}
                    style={
                      {
                        "--depth": depth,
                        "--rarity": rarity.couleur,
                        zIndex: total - depth,
                      } as CSSProperties
                    }
                  >
                    <div className="booster-card-inner">
                      <div className="booster-card-face booster-card-back">
                        <OwlLogo className="tw:h-20 tw:w-20" />
                        <span className="booster-card-back-title">Musée des réussites</span>
                      </div>
                      <div className={`booster-card-face booster-card-front ${rarity.ordre >= 4 ? "is-holo" : ""}`}>
                        <div className="booster-card-art">
                          <CardVisual
                            card={entry.card}
                            imgClassName="tw:h-full tw:w-full tw:object-cover"
                            emojiClassName="tw:text-5xl"
                          />
                        </div>
                        <div className="tw:flex tw:items-center tw:justify-between tw:gap-1 tw:px-2 tw:pt-2">
                          <span className={`rarity-badge rarity-${entry.card.rarete} tw:px-1.5 tw:py-0 tw:text-[10px]`}>
                            {rarity.label}
                          </span>
                          {entry.isNew && (
                            <span className="tw:rounded-full tw:bg-emerald-400/20 tw:px-1.5 tw:text-[10px] tw:font-bold tw:text-emerald-300">
                              Nouvelle !
                            </span>
                          )}
                        </div>
                        <p className="tw:m-0 tw:px-2 tw:pt-1.5 tw:text-left tw:text-sm tw:font-extrabold tw:leading-tight tw:text-white">
                          {entry.card.nom}
                        </p>
                        <p className="tw:m-0 tw:px-2 tw:pt-1 tw:text-left tw:text-[10px] tw:text-[var(--color-museum-muted)]">
                          {entry.card.annee} · {CATEGORIES[entry.card.categorie]}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        )}

        {/* Sachet scellé Owl */}
        {showPack && (
          <div className={`booster-pack is-${stage}`} aria-hidden="true">
            <div className="booster-glow" />
            <div className="booster-piece booster-top" style={{ clipPath: TOP_PIECE_CLIP }}>
              <div className="booster-crimp" />
            </div>
            <div className="booster-piece booster-bottom" style={{ clipPath: BOTTOM_PIECE_CLIP }}>
              <div className="booster-label">
                <OwlLogo className="tw:h-24 tw:w-24 tw:drop-shadow-[0_6px_14px_rgba(0,0,0,0.5)]" />
                <span className="booster-title">Owl</span>
                <span className="booster-subtitle">Musée des réussites</span>
                <span className="booster-count">Booster · {total} cartes</span>
              </div>
              <div className="booster-crimp booster-crimp-bottom" />
            </div>
            <div className="booster-shine" />
          </div>
        )}
      </button>

      <p className="tw:m-0 tw:text-sm tw:font-semibold tw:text-white" aria-hidden="true">
        {instruction}
      </p>

      {/* Cartes déjà révélées */}
      <ol className="tw:m-0 tw:flex tw:min-h-[4.5rem] tw:list-none tw:flex-wrap tw:justify-center tw:gap-2 tw:p-0" aria-label="Cartes révélées">
        {revealed.map((entry, i) => (
          <li
            key={`${entry.card.id}-${i}`}
            className="booster-thumb"
            style={{ "--rarity": RARITIES[entry.card.rarete].couleur } as CSSProperties}
            title={`${entry.card.nom} (${RARITIES[entry.card.rarete].label})`}
          >
            <CardVisual card={entry.card} imgClassName="tw:h-full tw:w-full tw:object-cover" emojiClassName="tw:text-2xl" />
          </li>
        ))}
      </ol>

      <button type="button" onClick={() => onCompleteRef.current()} className="btn btn-secondary tw:text-xs">
        Tout révéler
      </button>
    </div>
  );
}
