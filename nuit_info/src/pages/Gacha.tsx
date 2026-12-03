import { useEffect, useRef, useState, type FormEvent } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { PROFILE_UPDATED_EVENT } from "../components/Header";
import MuseumCard from "../components/MuseumCard";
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
  cooldownRemaining,
  GACHA_COOLDOWN_MS,
  type Profile,
} from "../store/profile";
import {
  getCurrentProfile,
  login,
  saveProfile,
  validatePseudo,
} from "../store/profileRepo";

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

  // Formulaire de connexion rapide si aucun profil n'est connecté
  const [pseudoInput, setPseudoInput] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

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

  const remainingMs = profile ? cooldownRemaining(profile, now) : 0;
  const isCooldownActive = profile !== null && remainingMs > 0;

  // Timer temps réel uniquement lorsque le cooldown est actif (sobriété CPU)
  useEffect(() => {
    if (!isCooldownActive) return;

    const intervalId = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [isCooldownActive]);

  const handleQuickLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationError = validatePseudo(pseudoInput);
    if (validationError) {
      setLoginError(validationError);
      return;
    }

    setLoginError(null);
    setIsLoggingIn(true);
    try {
      const loggedProfile = await login(pseudoInput);
      setProfile(loggedProfile);
      setNow(Date.now());
      setPseudoInput("");
      window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
    } catch (error) {
      setLoginError(
        error instanceof Error ? error.message : "Impossible de créer ou charger ce profil."
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handlePull = async () => {
    if (!profile || isSavingPull || phase === "opening") return;

    const pullTime = Date.now();
    setNow(pullTime);

    if (cooldownRemaining(profile, pullTime) > 0) {
      setPullError("Le pack Wikimaster est encore en recharge.");
      return;
    }

    setPullError(null);
    setIsSavingPull(true);

    try {
      const outcome = executeFreeGachaPull(profile, pullTime);
      const saved = await saveProfile(outcome.profile);
      setProfile(saved);
      setLastOutcome({ ...outcome, profile: saved });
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
        error instanceof Error ? error.message : "Une erreur est survenue lors du tirage."
      );
    } finally {
      setIsSavingPull(false);
    }
  };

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
            Chargement de votre espace Wikimaster…
          </p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <>
        <Helmet>
          <title>Gacha Wikimaster — Connexion requise — Musée des réussites</title>
          <meta
            name="description"
            content="Connectez-vous pour ouvrir votre pack gratuit Wikimaster toutes les 4 heures et collectionner les grandes réussites de l'Humanité."
          />
        </Helmet>

        <div className="page-container">
          <section className="museum-panel tw:mx-auto tw:max-w-xl tw:p-6 tw:sm:p-8">
            <span className="tw:inline-flex tw:items-center tw:gap-2 tw:rounded-full tw:border tw:border-[var(--color-museum-accent-light)]/35 tw:bg-[var(--color-museum-accent)]/20 tw:px-3.5 tw:py-1 tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-accent-light)]">
              Accès joueur requis
            </span>
            <h1 className="page-title tw:mt-3">Gacha à la Wikimaster</h1>
            <p className="page-subtitle">
              Identifiez-vous avec un pseudo pour ouvrir vos packs gratuits toutes les 4 heures,
              suivre votre compte à rebours et enregistrer vos cartes dans votre collection.
            </p>

            <form onSubmit={(e) => void handleQuickLogin(e)} noValidate className="tw:mt-6 tw:space-y-4">
              <div>
                <label htmlFor="gacha-pseudo" className="form-label">
                  Votre pseudo de collectionneur
                </label>
                <input
                  id="gacha-pseudo"
                  type="text"
                  value={pseudoInput}
                  onChange={(e) => setPseudoInput(e.target.value)}
                  placeholder="Ex. MarieCurie_2026"
                  autoComplete="username"
                  maxLength={20}
                  aria-invalid={loginError ? "true" : undefined}
                  aria-describedby={loginError ? "gacha-pseudo-error" : "gacha-pseudo-help"}
                  className="form-input"
                />
                <p id="gacha-pseudo-help" className="tw:mt-1.5 tw:text-xs tw:text-[var(--color-museum-muted)]">
                  3 à 20 caractères (lettres, chiffres, tirets ou underscores). Crée automatiquement
                  un profil avec 100 points offerts si le pseudo est nouveau.
                </p>
                {loginError && (
                  <p id="gacha-pseudo-error" role="alert" className="form-error">
                    {loginError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoggingIn}
                className="btn btn-primary tw:w-full"
              >
                {isLoggingIn ? "Connexion en cours…" : "Accéder au Gacha Wikimaster"}
              </button>
            </form>

            <p className="tw:mt-5 tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/70 tw:p-3.5 tw:text-xs tw:text-[var(--color-museum-muted)]">
              <strong className="tw:text-white">Conforme by design :</strong> votre pseudo, votre
              minuteur de tirage et votre collection restent stockés localement dans votre navigateur
              (<code className="tw:text-white">localStorage</code>), sans serveur tiers ni traceur.{" "}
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

  const cooldownElapsedPercent = Math.min(
    100,
    Math.max(0, Math.round(((GACHA_COOLDOWN_MS - remainingMs) / GACHA_COOLDOWN_MS) * 100))
  );
  const nextPullTimeLabel =
    profile.lastGachaPullAt !== null
      ? new Date(profile.lastGachaPullAt + GACHA_COOLDOWN_MS).toLocaleTimeString("fr-FR", {
          hour: "2-digit",
          minute: "2-digit",
        })
      : null;

  const canDrawNow = remainingMs === 0 && !isSavingPull && phase !== "opening";
  const openingRarityColor = lastOutcome
    ? RARITIES[lastOutcome.card.rarete].couleur
    : "#38bdf8";

  return (
    <>
      <Helmet>
        <title>Gacha Wikimaster — Musée des réussites de l&apos;Humanité</title>
        <meta
          name="description"
          content="Ouvrez votre pack gratuit Wikimaster toutes les 4 heures pour collectionner les 27 cartes du Musée des réussites de l'Humanité (2006–2046)."
        />
      </Helmet>

      <div className="page-container">
        {/* En-tête + barre de statut joueur */}
        <header className="tw:mb-8 tw:flex tw:flex-col tw:gap-5 tw:lg:flex-row tw:lg:items-end tw:lg:justify-between">
          <div>
            <span className="tw:inline-flex tw:items-center tw:gap-2 tw:rounded-full tw:border tw:border-[var(--color-museum-accent-light)]/35 tw:bg-[var(--color-museum-accent)]/20 tw:px-3.5 tw:py-1 tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-accent-light)]">
              Tirage encyclopédique · Gratuit toutes les 4 h
            </span>
            <h1 className="page-title tw:mt-3">Gacha à la Wikimaster</h1>
            <p className="page-subtitle tw:max-w-2xl">
              Ouvrez votre pack périodique pour révéler une grande réussite de l&apos;Humanité
              (2006–2046) et enrichir les archives du Musée.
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
                Collection
              </p>
              <p className="tw:text-sm tw:font-bold tw:text-white tw:tabular-nums">
                {stats.decouvertes} / {stats.total} ({discoveryPercent} %)
              </p>
            </div>
            <div className="tw:h-8 tw:w-px tw:bg-[var(--color-museum-border)]" aria-hidden="true" />
            <span className="points-pill" title="Solde de points virtuels">
              <span aria-hidden="true">★</span>
              <span>{profile.points} pts</span>
            </span>
          </div>
        </header>

        <div className="tw:grid tw:grid-cols-1 tw:gap-8 tw:lg:grid-cols-12">
          {/* Colonne principale : Pack / Révélation / Cooldown */}
          <section aria-label="Zone de tirage Wikimaster" className="tw:lg:col-span-7">
            <div className="museum-panel tw:relative tw:overflow-hidden tw:p-6 tw:sm:p-8">
              {/* Annonce accessible des changements d'état */}
              <div className="tw:sr-only" aria-live="polite">
                {phase === "opening" && "Ouverture du pack Wikimaster en cours…"}
                {phase === "revealed" &&
                  lastOutcome &&
                  `Carte obtenue : ${lastOutcome.card.nom}, rareté ${
                    RARITIES[lastOutcome.card.rarete].label
                  }. ${lastOutcome.isNew ? "Nouvelle carte !" : `Doublon (${lastOutcome.copiesAfter} exemplaires).`}`}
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
                    className="wikimaster-pack-opening tw:relative tw:flex tw:h-64 tw:w-48 tw:flex-col tw:items-center tw:justify-center tw:rounded-2xl tw:border-2 tw:bg-[var(--color-museum-elevated)] tw:p-5"
                    style={{
                      borderColor: openingRarityColor,
                      boxShadow: `0 0 48px -6px ${openingRarityColor}`,
                    }}
                    aria-hidden="true"
                  >
                    <span className="tw:text-5xl">🏛️</span>
                    <span className="tw:mt-3 tw:text-xs tw:font-extrabold tw:uppercase tw:tracking-widest tw:text-white">
                      Pack Wikimaster
                    </span>
                    <span className="tw:mt-1 tw:text-[11px] tw:text-[var(--color-museum-muted)]">
                      Décachetage…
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

              {/* Phase 2 : Carte tirée révélée */}
              {phase === "revealed" && lastOutcome && (
                <div className="tw:space-y-6">
                  <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3">
                    <div>
                      <h2 className="tw:text-xl tw:font-extrabold tw:text-white">
                        {lastOutcome.isNew ? "Nouvelle archive découverte !" : "Archive déjà répertoriée"}
                      </h2>
                      <p className="tw:mt-0.5 tw:text-sm tw:text-[var(--color-museum-muted)]">
                        {lastOutcome.isNew
                          ? "Cette réussite vient d'être ajoutée à votre collection du Musée."
                          : `Vous possédez désormais ${lastOutcome.copiesAfter} exemplaires (défaussable pour +${lastOutcome.card.valeurPointsDefausse} pts).`}
                      </p>
                    </div>
                  </div>

                  <MuseumCard
                    card={lastOutcome.card}
                    isNew={lastOutcome.isNew}
                    copies={lastOutcome.copiesAfter}
                    animateReveal
                  />

                  {/* Bloc de compte à rebours après tirage */}
                  <div className="tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/80 tw:p-4">
                    <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2">
                      <span className="tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-muted)]">
                        {remainingMs > 0 ? "Prochain pack Wikimaster" : "Nouveau pack prêt !"}
                      </span>
                      <span className="tw:font-mono tw:text-base tw:font-extrabold tw:text-[var(--color-museum-accent-light)] tw:tabular-nums">
                        {remainingMs > 0 ? formatCooldown(remainingMs) : "00:00:00"}
                      </span>
                    </div>
                    <div
                      className="tw:mt-2.5 tw:h-2 tw:w-full tw:overflow-hidden tw:rounded-full tw:bg-[var(--color-museum-elevated)]"
                      aria-hidden="true"
                    >
                      <div
                        className="tw:h-full tw:rounded-full tw:bg-[var(--color-museum-accent-light)] tw:transition-[width] tw:duration-500"
                        style={{ width: `${remainingMs === 0 ? 100 : cooldownElapsedPercent}%` }}
                      />
                    </div>
                    <div className="tw:mt-4 tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3">
                      {remainingMs === 0 ? (
                        <button
                          type="button"
                          onClick={() => void handlePull()}
                          disabled={!canDrawNow}
                          className="btn btn-primary"
                        >
                          Ouvrir un nouveau pack
                        </button>
                      ) : (
                        <button type="button" disabled aria-disabled="true" className="btn btn-secondary">
                          Rechargement · {formatCooldown(remainingMs)}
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
                </div>
              )}

              {/* Phase 3 : État initial — Pack prêt OU Cooldown actif */}
              {phase === "idle" && (
                <div className="tw:flex tw:flex-col tw:items-center tw:text-center">
                  {remainingMs === 0 ? (
                    <>
                      {/* Visuel du booster prêt à ouvrir */}
                      <div className="tw:relative tw:my-2 tw:flex tw:h-64 tw:w-48 tw:flex-col tw:items-center tw:justify-between tw:rounded-2xl tw:border-2 tw:border-[var(--color-museum-accent-light)]/70 tw:bg-gradient-to-b tw:from-[var(--color-museum-elevated)] tw:via-[var(--color-museum-surface)] tw:to-[var(--color-museum-bg)] tw:p-5 tw:shadow-[0_18px_50px_-12px_rgba(56,189,248,0.45)]">
                        <span className="tw:rounded-full tw:border tw:border-[var(--color-museum-emerald)]/40 tw:bg-[var(--color-museum-emerald)]/15 tw:px-2.5 tw:py-0.5 tw:text-[11px] tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-emerald)]">
                          Disponible
                        </span>

                        <div className="tw:flex tw:flex-col tw:items-center">
                          <span className="tw:text-5xl" aria-hidden="true">
                            🏛️
                          </span>
                          <span className="tw:mt-3 tw:text-sm tw:font-extrabold tw:uppercase tw:tracking-wider tw:text-white">
                            Pack Wikimaster
                          </span>
                          <span className="tw:mt-1 tw:text-xs tw:text-[var(--color-museum-muted)]">
                            1 carte · 2006–2046
                          </span>
                        </div>

                        <span className="tw:text-[11px] tw:font-semibold tw:text-[var(--color-museum-accent-light)]">
                          Tirage gratuit
                        </span>
                      </div>

                      <h2 className="tw:mt-5 tw:text-xl tw:font-extrabold tw:text-white">
                        Votre tirage gratuit est prêt !
                      </h2>
                      <p className="tw:mt-1.5 tw:max-w-md tw:text-sm tw:text-[var(--color-museum-muted)]">
                        Décachetez ce pack pour tirer une carte aléatoire du Musée. Le prochain
                        tirage sera disponible après un rechargement de 4 heures.
                      </p>

                      <button
                        type="button"
                        onClick={() => void handlePull()}
                        disabled={!canDrawNow}
                        className="btn btn-primary tw:mt-6 tw:px-7 tw:py-3 tw:text-base"
                      >
                        {isSavingPull ? "Tirage en cours…" : "Ouvrir le pack Wikimaster"}
                      </button>
                    </>
                  ) : (
                    <>
                      {/* Visuel du booster verrouillé pendant le cooldown */}
                      <div className="tw:relative tw:my-2 tw:flex tw:h-60 tw:w-48 tw:flex-col tw:items-center tw:justify-between tw:rounded-2xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/80 tw:p-5">
                        <span className="tw:rounded-full tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-elevated)] tw:px-2.5 tw:py-0.5 tw:text-[11px] tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-muted)]">
                          En recharge
                        </span>

                        <div className="tw:flex tw:flex-col tw:items-center">
                          <span className="tw:text-4xl tw:opacity-75" aria-hidden="true">
                            ⏳
                          </span>
                          <span className="tw:mt-3 tw:font-mono tw:text-2xl tw:font-extrabold tw:text-[var(--color-museum-accent-light)] tw:tabular-nums">
                            {formatCooldown(remainingMs)}
                          </span>
                          {nextPullTimeLabel && (
                            <span className="tw:mt-1 tw:text-xs tw:text-[var(--color-museum-muted)]">
                              Prêt à {nextPullTimeLabel}
                            </span>
                          )}
                        </div>

                        <div
                          className="tw:h-2 tw:w-full tw:overflow-hidden tw:rounded-full tw:bg-[var(--color-museum-elevated)]"
                          aria-hidden="true"
                        >
                          <div
                            className="tw:h-full tw:rounded-full tw:bg-[var(--color-museum-accent-light)] tw:transition-[width] tw:duration-500"
                            style={{ width: `${cooldownElapsedPercent}%` }}
                          />
                        </div>
                      </div>

                      <h2 className="tw:mt-5 tw:text-xl tw:font-extrabold tw:text-white">
                        Pack Wikimaster en rechargement
                      </h2>
                      <p className="tw:mt-1.5 tw:max-w-md tw:text-sm tw:text-[var(--color-museum-muted)]">
                        Vous avez déjà réclamé votre pack gratuit. Revenez dans{" "}
                        <strong className="tw:font-semibold tw:text-white tw:tabular-nums">
                          {formatCooldown(remainingMs)}
                        </strong>{" "}
                        ou utilisez vos points au Casino en attendant !
                      </p>

                      <div className="tw:mt-6 tw:flex tw:flex-wrap tw:items-center tw:justify-center tw:gap-3">
                        <button type="button" disabled aria-disabled="true" className="btn btn-secondary">
                          Tirage verrouillé ({formatCooldown(remainingMs)})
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

          {/* Colonne latérale : Table des probabilités Wikimaster & Progression */}
          <aside aria-label="Probabilités et progression" className="tw:space-y-6 tw:lg:col-span-5">
            <section className="museum-panel tw:p-6">
              <div className="tw:flex tw:items-center tw:justify-between tw:gap-2">
                <h2 className="tw:text-base tw:font-bold tw:text-white">
                  Probabilités Wikimaster
                </h2>
                <span className="tw:text-xs tw:font-semibold tw:text-[var(--color-museum-accent-light)]">
                  Taux officiels
                </span>
              </div>
              <p className="tw:mt-1.5 tw:text-xs tw:text-[var(--color-museum-muted)]">
                Chaque pack tire une rareté selon les poids ci-dessous, puis une carte équiprobable
                parmi cette rareté.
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
                          +{rarity.valeurPointsDefausse} pts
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
