import { useEffect, useRef, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { PROFILE_UPDATED_EVENT } from "../components/Header";
import MuseumCard from "../components/MuseumCard";
import { henriReactToCards } from "../henri/henriBus";
import { unhideCards } from "../store/preferencesRepo";
import { CARDS } from "../data/cards";
import { RARITIES } from "../data/rarities";
import {
  executeFreeGachaPull,
  formatCooldown,
  getRarityDiscoveryProgress,
  type GachaPullOutcome,
} from "../lib/gacha";
import {
  collectionStats,
  formatCoins,
  GACHA_CARDS_PER_PULL,
  GACHA_MAX_PULLS,
  GACHA_RECHARGE_INTERVAL_MS,
  getGachaState,
  type Profile,
} from "../store/profile";
import { getCurrentProfile, runProfileTransaction, subscribeToProfile } from "../store/profileRepo";

type RevealPhase = "idle" | "opening" | "revealed";

const REVEAL_DURATION_MS = 850;

export default function Gacha() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => Date.now());

  // État du tirage et de l'animation de révélation
  const [phase, setPhase] = useState<RevealPhase>("idle");
  const [lastOutcome, setLastOutcome] = useState<GachaPullOutcome | null>(null);
  const [pullError, setPullError] = useState<string | null>(null);
  const [isSavingPull, setIsSavingPull] = useState(false);

  const revealTimerRef = useRef<number | null>(null);

  const clearRevealTimer = () => {
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
  };

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      const current = await getCurrentProfile();
      if (active) {
        setProfile(current);
        setNow(Date.now());
        setLoading(false);
      }
    };

    void loadProfile();

    const handleSync = () => {
      void loadProfile();
    };

    window.addEventListener("storage", handleSync);
    window.addEventListener(PROFILE_UPDATED_EVENT, handleSync);

    return () => {
      active = false;
      clearRevealTimer();
      window.removeEventListener("storage", handleSync);
      window.removeEventListener(PROFILE_UPDATED_EVENT, handleSync);
    };
  }, []);

  const profileId = profile?.id ?? null;

  useEffect(() => {
    if (!profileId) return;
    return subscribeToProfile(profileId, (synced) => {
      setProfile(synced);
      setNow(Date.now());
    });
  }, [profileId]);

  const gachaState = profile ? getGachaState(profile, now) : null;
  const isRecharging = gachaState !== null && !gachaState.isFull;

  // Timer temps réel uniquement lorsqu'au moins un tirage est en cours de recharge (sobriété CPU)
  useEffect(() => {
    if (!isRecharging) return;

    const intervalId = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [isRecharging]);

  const handlePull = async () => {
    if (!profile || isSavingPull || phase === "opening") return;

    const pullTime = Date.now();
    setNow(pullTime);

    const stateAtPull = getGachaState(profile, pullTime);
    if (stateAtPull.availablePulls <= 0) {
      setPullError("Aucun tirage disponible. Recharge en cours.");
      return;
    }

    setPullError(null);
    setIsSavingPull(true);

    try {
      const { profile: saved, result: outcome } = await runProfileTransaction(
        profile,
        (latest, txNow) => {
          const res = executeFreeGachaPull(latest, txNow);
          return { profile: res.profile, result: res };
        },
      );
      setProfile(saved);
      setLastOutcome({ ...outcome, profile: saved });
      // Une carte jetée puis re-tirée réapparaît dans l'album.
      void unhideCards(outcome.cards.map((entry) => entry.card.id));
      window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));

      const prefersReducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      clearRevealTimer();
      if (prefersReducedMotion) {
        setPhase("revealed");
      } else {
        setPhase("opening");
        revealTimerRef.current = window.setTimeout(() => {
          setPhase("revealed");
          revealTimerRef.current = null;
        }, REVEAL_DURATION_MS);
      }
    } catch (error) {
      setPullError(
        error instanceof Error ? error.message : "Une erreur est survenue lors du tirage.",
      );
    } finally {
      setIsSavingPull(false);
    }
  };

  // Henri commente le tirage dès que les cartes sont révélées (fanfare si légendaire).
  useEffect(() => {
    if (phase === "revealed" && lastOutcome) {
      henriReactToCards(lastOutcome.cards.map((entry) => entry.card));
    }
  }, [phase, lastOutcome]);

  const handleSkipAnimation = () => {
    clearRevealTimer();
    if (lastOutcome) {
      setPhase("revealed");
    }
  };

  if (loading) {
    return (
      <div className="page-container">
        <div className="museum-panel tw:mx-auto tw:flex tw:max-w-xl tw:flex-col tw:items-center tw:gap-4 tw:p-10">
          <div
            className="tw:h-10 tw:w-10 tw:animate-spin tw:rounded-full tw:border-4 tw:border-[var(--color-museum-border)] tw:border-t-[var(--color-museum-accent-light)]"
            aria-hidden="true"
          />
          <p className="tw:text-sm tw:text-[var(--color-museum-muted)]">
            Chargement de votre espace Gacha…
          </p>
        </div>
      </div>
    );
  }

  if (!profile || !gachaState) {
    return (
      <>
        <Helmet>
          <title>Gacha du Musée — Connexion requise — Musée des réussites</title>
          <meta
            name="description"
            content={`Connectez-vous pour ouvrir vos packs de ${GACHA_CARDS_PER_PULL} cartes (jusqu'à ${GACHA_MAX_PULLS} tirages, +1 toutes les 10 minutes) et collectionner les grandes réussites de l'Humanité.`}
          />
        </Helmet>

        <div className="page-container">
          <section className="museum-panel tw:mx-auto tw:max-w-xl tw:p-6 tw:sm:p-8">
            <span className="tw:inline-flex tw:items-center tw:gap-2 tw:rounded-full tw:border tw:border-[var(--color-museum-accent-light)]/35 tw:bg-[var(--color-museum-accent)]/20 tw:px-3.5 tw:py-1 tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-accent-light)]">
              Accès joueur requis
            </span>
            <h1 className="page-title tw:mt-3">Gacha du Musée</h1>
            <p className="page-subtitle">
              Connectez-vous pour ouvrir vos packs de {GACHA_CARDS_PER_PULL} cartes (stock de{" "}
              {GACHA_MAX_PULLS} tirages, +1 rechargé toutes les 10 minutes) et enregistrer vos
              cartes dans votre collection.
            </p>

            <div className="tw:mt-6 tw:flex tw:flex-col tw:gap-3 tw:sm:flex-row">
              <Link to="/login" state={{ from: "/gacha" }} className="btn btn-primary tw:flex-1">
                Se connecter
              </Link>
              <Link
                to="/inscription"
                state={{ from: "/gacha" }}
                className="btn btn-secondary tw:flex-1"
              >
                Créer un compte
              </Link>
            </div>

            <p className="tw:mt-5 tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/70 tw:p-3.5 tw:text-xs tw:text-[var(--color-museum-muted)]">
              <strong className="tw:text-white">Conforme by design :</strong> votre stock de
              tirages et votre collection sont sauvegardés dans votre base de données dédiée, sans
              traceur publicitaire.{" "}
              <Link
                to="/mentions-legales#donnees"
                className="tw:font-semibold tw:text-[var(--color-museum-accent-light)] tw:underline"
              >
                En savoir plus
              </Link>
              .
            </p>
          </section>
        </div>
      </>
    );
  }

  const stats = collectionStats(profile, CARDS.length);
  const discoveryPercent = Math.round((stats.decouvertes / stats.total) * 100);
  const rarityProgress = getRarityDiscoveryProgress(profile);

  const { availablePulls, maxPulls, nextRechargeMs, isFull } = gachaState;
  const rechargeElapsedPercent = isFull
    ? 100
    : Math.min(
        100,
        Math.max(
          0,
          Math.round(
            ((GACHA_RECHARGE_INTERVAL_MS - nextRechargeMs) / GACHA_RECHARGE_INTERVAL_MS) * 100,
          ),
        ),
      );

  const canDrawNow = availablePulls > 0 && !isSavingPull && phase !== "opening";

  const highestRarityColor = lastOutcome
    ? lastOutcome.cards.reduce((best, entry) => {
        const currentOrder = RARITIES[entry.card.rarete].ordre;
        const bestOrder = RARITIES[best.card.rarete].ordre;
        return currentOrder > bestOrder ? entry : best;
      }, lastOutcome.cards[0]).card.rarete
    : null;
  const openingRarityColor = highestRarityColor ? RARITIES[highestRarityColor].couleur : "#38bdf8";

  return (
    <>
      <Helmet>
        <title>Gacha du Musée — Musée des réussites de l&apos;Humanité</title>
        <meta
          name="description"
          content={`Ouvrez des packs de ${GACHA_CARDS_PER_PULL} cartes (jusqu'à ${maxPulls} tirages, +1 toutes les 10 minutes) pour collectionner les ${CARDS.length.toLocaleString("fr-FR")} cartes du Musée des réussites de l'Humanité (2006–2046).`}
        />
      </Helmet>

      <div className="page-container">
        {/* En-tête + barre de statut joueur */}
        <header className="tw:mb-8 tw:flex tw:flex-col tw:gap-5 tw:lg:flex-row tw:lg:items-end tw:lg:justify-between">
          <div>
            <span className="tw:inline-flex tw:items-center tw:gap-2 tw:rounded-full tw:border tw:border-[var(--color-museum-accent-light)]/35 tw:bg-[var(--color-museum-accent)]/20 tw:px-3.5 tw:py-1 tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-accent-light)]">
              Packs de {GACHA_CARDS_PER_PULL} cartes · Jusqu&apos;à {maxPulls} tirages (+1 / 10 min)
            </span>
            <h1 className="page-title tw:mt-3">Gacha du Musée</h1>
            <p className="page-subtitle tw:max-w-2xl">
              Ouvrez un pack de {GACHA_CARDS_PER_PULL} cartes pour révéler les grandes réussites de
              l&apos;Humanité (2006–2046) et enrichir les archives du Musée.
            </p>
          </div>

          <div className="museum-panel tw:flex tw:flex-wrap tw:items-center tw:gap-4 tw:px-4 tw:py-3">
            <div>
              <p className="tw:text-[11px] tw:font-semibold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-muted)]">
                Visiteur
              </p>
              <p className="tw:text-sm tw:font-bold tw:text-white">{profile.pseudo}</p>
            </div>
            <div className="tw:h-8 tw:w-px tw:bg-[var(--color-museum-border)]" aria-hidden="true" />
            <div>
              <p className="tw:text-[11px] tw:font-semibold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-muted)]">
                Tirages
              </p>
              <p className="tw:text-sm tw:font-bold tw:text-[var(--color-museum-accent-light)] tw:tabular-nums">
                {availablePulls} / {maxPulls}
              </p>
            </div>
            <div className="tw:h-8 tw:w-px tw:bg-[var(--color-museum-border)]" aria-hidden="true" />
            <div>
              <p className="tw:text-[11px] tw:font-semibold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-muted)]">
                Collection
              </p>
              <p className="tw:text-sm tw:font-bold tw:text-white tw:tabular-nums">
                {stats.decouvertes} / {stats.total} ({discoveryPercent} %)
              </p>
            </div>
            <div className="tw:h-8 tw:w-px tw:bg-[var(--color-museum-border)]" aria-hidden="true" />
            <span className="points-pill" title="Solde de coins">
              <span aria-hidden="true">🪙</span>
              <span>{formatCoins(profile.coins)} coins</span>
            </span>
          </div>
        </header>

        <div className="tw:grid tw:grid-cols-1 tw:gap-8 tw:lg:grid-cols-12">
          {/* Colonne principale : Pack / Révélation / Recharge */}
          <section aria-label="Zone de tirage du Musée" className="tw:lg:col-span-7">
            <div className="museum-panel tw:relative tw:overflow-hidden tw:p-6 tw:sm:p-8">
              {/* Annonce accessible des changements d'état */}
              <div className="tw:sr-only" aria-live="polite">
                {phase === "opening" && "Ouverture du pack du Musée en cours…"}
                {phase === "revealed" &&
                  lastOutcome &&
                  `Pack de ${lastOutcome.cards.length} cartes ouvert : ${lastOutcome.newCount} nouvelle(s), ${lastOutcome.duplicateCount} doublon(s).`}
              </div>

              {/* Jauge des tirages (10 max, +1 toutes les 10 min) */}
              <div className="tw:mb-6 tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/80 tw:p-4">
                <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2">
                  <div>
                    <span className="tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-muted)]">
                      Réserve de tirages
                    </span>
                    <p className="tw:text-base tw:font-extrabold tw:text-white tw:tabular-nums">
                      {availablePulls} / {maxPulls} disponible{availablePulls > 1 ? "s" : ""}
                    </p>
                  </div>
                  <div className="tw:text-right">
                    <span className="tw:text-xs tw:font-semibold tw:text-[var(--color-museum-muted)]">
                      {isFull ? "Stock complet" : "Prochain +1 dans"}
                    </span>
                    <p className="tw:font-mono tw:text-base tw:font-extrabold tw:text-[var(--color-museum-accent-light)] tw:tabular-nums">
                      {isFull ? "MAX (10/10)" : formatCooldown(nextRechargeMs)}
                    </p>
                  </div>
                </div>

                {/* Segments visuels 1..10 */}
                <div className="tw:mt-3 tw:grid tw:grid-cols-10 tw:gap-1" aria-hidden="true">
                  {Array.from({ length: maxPulls }, (_, idx) => {
                    const filled = idx < availablePulls;
                    const rechargingThis = idx === availablePulls && !isFull;
                    return (
                      <div
                        key={idx}
                        className={`tw:h-2 tw:overflow-hidden tw:rounded-full ${
                          filled
                            ? "tw:bg-[var(--color-museum-emerald)]"
                            : "tw:bg-[var(--color-museum-elevated)]"
                        }`}
                      >
                        {rechargingThis && (
                          <div
                            className="tw:h-full tw:bg-[var(--color-museum-accent-light)] tw:transition-[width] tw:duration-500"
                            style={{ width: `${rechargeElapsedPercent}%` }}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {pullError && (
                <p
                  role="alert"
                  className="tw:mb-5 tw:rounded-xl tw:border tw:border-[var(--color-museum-crimson)]/45 tw:bg-[var(--color-museum-crimson)]/10 tw:px-4 tw:py-3 tw:text-sm tw:text-[#fca5a5]"
                >
                  {pullError}
                </p>
              )}

              {/* Phase 1 : Ouverture animée du pack */}
              {phase === "opening" && (
                <div className="tw:flex tw:min-h-[24rem] tw:flex-col tw:items-center tw:justify-center tw:gap-6 tw:text-center">
                  <div
                    className="museum-pack-opening tw:relative tw:flex tw:h-64 tw:w-48 tw:flex-col tw:items-center tw:justify-center tw:rounded-2xl tw:border-2 tw:bg-[var(--color-museum-elevated)] tw:p-5"
                    style={{
                      borderColor: openingRarityColor,
                      boxShadow: `0 0 48px -6px ${openingRarityColor}`,
                    }}
                    aria-hidden="true"
                  >
                    <span className="tw:text-5xl">🏛️</span>
                    <span className="tw:mt-3 tw:text-xs tw:font-extrabold tw:uppercase tw:tracking-widest tw:text-white">
                      Pack du Musée
                    </span>
                    <span className="tw:mt-1 tw:text-[11px] tw:text-[var(--color-museum-muted)]">
                      Décachetage de {GACHA_CARDS_PER_PULL} cartes…
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleSkipAnimation}
                    className="btn btn-secondary tw:text-xs"
                  >
                    Passer l&apos;animation
                  </button>
                </div>
              )}

              {/* Phase 2 : Pack de 5 cartes révélées */}
              {phase === "revealed" && lastOutcome && (
                <div className="tw:space-y-6">
                  <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3">
                    <div>
                      <h2 className="tw:text-xl tw:font-extrabold tw:text-white">
                        Pack de {lastOutcome.cards.length} cartes ouvert !
                      </h2>
                      <p className="tw:mt-0.5 tw:text-sm tw:text-[var(--color-museum-muted)]">
                        {lastOutcome.newCount} nouvelle{lastOutcome.newCount > 1 ? "s" : ""} découverte
                        {lastOutcome.newCount > 1 ? "s" : ""} · {lastOutcome.duplicateCount} doublon
                        {lastOutcome.duplicateCount > 1 ? "s" : ""} ajouté
                        {lastOutcome.duplicateCount > 1 ? "s" : ""} à votre album.
                      </p>
                    </div>
                  </div>

                  <div className="tw:grid tw:grid-cols-1 tw:gap-4 tw:sm:grid-cols-2">
                    {lastOutcome.cards.map((entry, idx) => (
                      <MuseumCard
                        key={`${entry.card.id}-${idx}`}
                        card={entry.card}
                        isNew={entry.isNew}
                        copies={entry.copiesAfter}
                        animateReveal
                      />
                    ))}
                  </div>

                  {/* Actions post-tirage */}
                  <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3 tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/80 tw:p-4">
                    {availablePulls > 0 ? (
                      <button
                        type="button"
                        onClick={() => void handlePull()}
                        disabled={!canDrawNow}
                        className="btn btn-primary"
                      >
                        {isSavingPull
                          ? "Tirage en cours…"
                          : `Ouvrir un autre pack (${availablePulls}/${maxPulls})`}
                      </button>
                    ) : (
                      <button type="button" disabled aria-disabled="true" className="btn btn-secondary">
                        Rechargement · {formatCooldown(nextRechargeMs)}
                      </button>
                    )}

                    <div className="tw:flex tw:flex-wrap tw:gap-2">
                      <Link to="/collection" className="btn btn-secondary">
                        Ma collection
                      </Link>
                      <Link to="/casino" className="btn btn-ghost">
                        Casino →
                      </Link>
                    </div>
                  </div>
                </div>
              )}

              {/* Phase 3 : État initial — Pack prêt OU 0/10 en recharge */}
              {phase === "idle" && (
                <div className="tw:flex tw:flex-col tw:items-center tw:text-center">
                  {availablePulls > 0 ? (
                    <>
                      {/* Visuel du booster prêt à ouvrir */}
                      <div className="tw:relative tw:my-2 tw:flex tw:h-64 tw:w-48 tw:flex-col tw:items-center tw:justify-between tw:rounded-2xl tw:border-2 tw:border-[var(--color-museum-accent-light)]/70 tw:bg-gradient-to-b tw:from-[var(--color-museum-elevated)] tw:via-[var(--color-museum-surface)] tw:to-[var(--color-museum-bg)] tw:p-5 tw:shadow-[0_18px_50px_-12px_rgba(56,189,248,0.45)]">
                        <span className="tw:rounded-full tw:border tw:border-[var(--color-museum-emerald)]/40 tw:bg-[var(--color-museum-emerald)]/15 tw:px-2.5 tw:py-0.5 tw:text-[11px] tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-emerald)]">
                          {availablePulls} / {maxPulls} prêts
                        </span>

                        <div className="tw:flex tw:flex-col tw:items-center">
                          <span className="tw:text-5xl" aria-hidden="true">
                            🏛️
                          </span>
                          <span className="tw:mt-3 tw:text-sm tw:font-extrabold tw:uppercase tw:tracking-wider tw:text-white">
                            Pack du Musée
                          </span>
                          <span className="tw:mt-1 tw:text-xs tw:text-[var(--color-museum-muted)]">
                            {GACHA_CARDS_PER_PULL} cartes · 2006–2046
                          </span>
                        </div>

                        <span className="tw:text-[11px] tw:font-semibold tw:text-[var(--color-museum-accent-light)]">
                          +1 tirage / 10 min
                        </span>
                      </div>

                      <h2 className="tw:mt-5 tw:text-xl tw:font-extrabold tw:text-white">
                        Votre pack de {GACHA_CARDS_PER_PULL} cartes est prêt !
                      </h2>
                      <p className="tw:mt-1.5 tw:max-w-md tw:text-sm tw:text-[var(--color-museum-muted)]">
                        Décachetez ce pack pour tirer {GACHA_CARDS_PER_PULL} cartes aléatoires du
                        Musée. Vous pouvez stocker jusqu&apos;à {maxPulls} tirages (+1 régénéré
                        toutes les 10 minutes).
                      </p>

                      <button
                        type="button"
                        onClick={() => void handlePull()}
                        disabled={!canDrawNow}
                        className="btn btn-primary tw:mt-6 tw:px-7 tw:py-3 tw:text-base"
                      >
                        {isSavingPull
                          ? "Tirage en cours…"
                          : `Ouvrir le pack (${GACHA_CARDS_PER_PULL} cartes)`}
                      </button>
                    </>
                  ) : (
                    <>
                      {/* Visuel du booster verrouillé quand 0/10 */}
                      <div className="tw:relative tw:my-2 tw:flex tw:h-60 tw:w-48 tw:flex-col tw:items-center tw:justify-between tw:rounded-2xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/80 tw:p-5">
                        <span className="tw:rounded-full tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-elevated)] tw:px-2.5 tw:py-0.5 tw:text-[11px] tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-muted)]">
                          0 / {maxPulls} · Recharge
                        </span>

                        <div className="tw:flex tw:flex-col tw:items-center">
                          <span className="tw:text-4xl tw:opacity-75" aria-hidden="true">
                            ⏳
                          </span>
                          <span className="tw:mt-3 tw:font-mono tw:text-2xl tw:font-extrabold tw:text-[var(--color-museum-accent-light)] tw:tabular-nums">
                            {formatCooldown(nextRechargeMs)}
                          </span>
                          <span className="tw:mt-1 tw:text-xs tw:text-[var(--color-museum-muted)]">
                            Prochain +1 tirage
                          </span>
                        </div>

                        <div
                          className="tw:h-2 tw:w-full tw:overflow-hidden tw:rounded-full tw:bg-[var(--color-museum-elevated)]"
                          aria-hidden="true"
                        >
                          <div
                            className="tw:h-full tw:rounded-full tw:bg-[var(--color-museum-accent-light)] tw:transition-[width] tw:duration-500"
                            style={{ width: `${rechargeElapsedPercent}%` }}
                          />
                        </div>
                      </div>

                      <h2 className="tw:mt-5 tw:text-xl tw:font-extrabold tw:text-white">
                        Tirages en cours de rechargement
                      </h2>
                      <p className="tw:mt-1.5 tw:max-w-md tw:text-sm tw:text-[var(--color-museum-muted)]">
                        Vous avez utilisé vos {maxPulls} tirages disponibles. Le prochain +1
                        tirage sera prêt dans{" "}
                        <strong className="tw:font-semibold tw:text-white tw:tabular-nums">
                          {formatCooldown(nextRechargeMs)}
                        </strong>{" "}
                        ou jouez vos coins au Casino en attendant !
                      </p>

                      <div className="tw:mt-6 tw:flex tw:flex-wrap tw:items-center tw:justify-center tw:gap-3">
                        <button type="button" disabled aria-disabled="true" className="btn btn-secondary">
                          Prochain +1 dans {formatCooldown(nextRechargeMs)}
                        </button>
                        <Link to="/casino" className="btn btn-primary">
                          Aller au Casino
                        </Link>
                        <Link to="/collection" className="btn btn-secondary">
                          Voir ma collection
                        </Link>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Colonne latérale : Table des probabilités & Progression */}
          <aside aria-label="Probabilités et progression" className="tw:space-y-6 tw:lg:col-span-5">
            <section className="museum-panel tw:p-6">
              <div className="tw:flex tw:items-center tw:justify-between tw:gap-2">
                <h2 className="tw:text-base tw:font-bold tw:text-white">
                  Probabilités du tirage
                </h2>
                <span className="tw:text-xs tw:font-semibold tw:text-[var(--color-museum-accent-light)]">
                  Taux officiels
                </span>
              </div>
              <p className="tw:mt-1.5 tw:text-xs tw:text-[var(--color-museum-muted)]">
                Chaque carte du pack de {GACHA_CARDS_PER_PULL} tire une rareté selon les poids
                ci-dessous, puis une carte équiprobable parmi cette rareté.
              </p>

              <div className="tw:mt-4 tw:overflow-hidden tw:rounded-xl tw:border tw:border-[var(--color-museum-border)]">
                <table className="tw:w-full tw:border-collapse tw:text-left tw:text-xs tw:sm:text-sm">
                  <thead className="tw:bg-[var(--color-museum-elevated)] tw:text-[11px] tw:uppercase tw:tracking-wider tw:text-white">
                    <tr>
                      <th scope="col" className="tw:px-3 tw:py-2.5">
                        Rareté
                      </th>
                      <th scope="col" className="tw:px-3 tw:py-2.5">
                        Taux
                      </th>
                      <th scope="col" className="tw:px-3 tw:py-2.5">
                        Album
                      </th>
                      <th scope="col" className="tw:px-3 tw:py-2.5">
                        Défausse
                      </th>
                    </tr>
                  </thead>
                  <tbody className="tw:divide-y tw:divide-[var(--color-museum-border)]">
                    {rarityProgress.map(({ rarityId, rarity, ownedCount, totalCount }) => (
                      <tr key={rarityId} className="tw:bg-[var(--color-museum-bg)]/50">
                        <td className="tw:px-3 tw:py-2.5">
                          <span className={`rarity-badge rarity-${rarityId}`}>{rarity.label}</span>
                        </td>
                        <td className="tw:px-3 tw:py-2.5 tw:font-bold tw:text-white tw:tabular-nums">
                          {Math.round(rarity.tauxGacha * 100)} %
                        </td>
                        <td className="tw:px-3 tw:py-2.5 tw:text-[var(--color-museum-muted)] tw:tabular-nums">
                          {ownedCount}/{totalCount}
                        </td>
                        <td className="tw:px-3 tw:py-2.5 tw:font-semibold tw:text-[var(--color-museum-accent-light)] tw:tabular-nums">
                          +{rarity.valeurCoinsDefausse} coins
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="tw:mt-3 tw:text-xs tw:text-[var(--color-museum-muted)]">
                Transparence totale :{" "}
                <Link
                  to="/mentions-legales#jeu-responsable"
                  className="tw:font-semibold tw:text-[var(--color-museum-accent-light)] tw:underline"
                >
                  consulter le détail légal
                </Link>
                .
              </p>
            </section>

            {/* Progression globale & raccourcis */}
            <section className="museum-panel tw:p-6">
              <h2 className="tw:text-base tw:font-bold tw:text-white">
                Avancement dans le Musée
              </h2>
              <div className="tw:mt-3 tw:space-y-2">
                <div className="tw:flex tw:items-center tw:justify-between tw:text-sm">
                  <span className="tw:text-[var(--color-museum-muted)]">Cartes découvertes</span>
                  <span className="tw:font-bold tw:text-white tw:tabular-nums">
                    {stats.decouvertes} / {stats.total}
                  </span>
                </div>
                <div
                  className="tw:h-2.5 tw:w-full tw:overflow-hidden tw:rounded-full tw:bg-[var(--color-museum-bg)]"
                  aria-hidden="true"
                >
                  <div
                    className="tw:h-full tw:rounded-full tw:bg-[var(--color-museum-emerald)]"
                    style={{ width: `${discoveryPercent}%` }}
                  />
                </div>
                <div className="tw:flex tw:items-center tw:justify-between tw:pt-1 tw:text-xs tw:text-[var(--color-museum-muted)]">
                  <span>Doublons disponibles à défausser</span>
                  <span className="tw:font-bold tw:text-white tw:tabular-nums">
                    {stats.doublons}
                  </span>
                </div>
              </div>

              <div className="tw:mt-5 tw:grid tw:grid-cols-1 tw:gap-2.5 tw:sm:grid-cols-2">
                <Link to="/collection" className="btn btn-secondary tw:w-full">
                  Ouvrir l&apos;album
                </Link>
                <Link to="/casino" className="btn btn-primary tw:w-full">
                  Jouer au Casino
                </Link>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </>
  );
}
