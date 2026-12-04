import { useCallback, useEffect, useRef, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { PROFILE_UPDATED_EVENT } from "../components/Header";
import { AmericanRouletteGame } from "../components/casino/AmericanRouletteGame";
import { BlackjackGame } from "../components/casino/BlackjackGame";
import CasinoScene3D from "../components/casino/CasinoScene3D";
import { DeckHud } from "../components/casino/DeckHud";
import { SlotMachineGame } from "../components/casino/SlotMachineGame";
import { loadCatalog, STARTER_DECK_COLLECTION } from "../data/cards";
import type { Card, CasinoGameId } from "../data/types";
import { clampCoins, formatBadgeCoins, formatCoins, STARTING_COINS, type Profile } from "../store/profile";
import { getCurrentProfile, runProfileTransaction, subscribeToProfile } from "../store/profileRepo";
import { casinoAudio } from "../utils/casinoAudio";
import { unhideCards } from "../store/preferencesRepo";
import { totalCardsInCollection } from "../utils/casinoRewards";
import { useModalFocus } from "../utils/useModalFocus";

const GAME_LABELS: Record<CasinoGameId, string> = {
  slot: "Machine à sous",
  blackjack: "Table de Blackjack",
  roulette: "Roulette Américaine (00)",
};

const RESCUE_PACK: Readonly<Record<string, number>> = {
  "N1-ECO-0001": 2,
  "N1-ECO-0005": 1,
  "N1-ECO-0009": 1,
  "N1-ENE-0001": 1,
  "N2-ESP-0005": 1,
};

export default function Casino() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [guestCoins, setGuestCoins] = useState(STARTING_COINS);
  const [guestCollection, setGuestCollection] = useState<Record<string, number>>(() => ({
    ...STARTER_DECK_COLLECTION,
  }));
  const [focusedGame, setFocusedGame] = useState<CasinoGameId | null>(null);
  const [nearGame, setNearGame] = useState<CasinoGameId | null>(null);
  const [spinningGame, setSpinningGame] = useState<CasinoGameId | null>(null);
  const [teleportRequest, setTeleportRequest] = useState<{
    target: CasinoGameId | "overview";
    seq: number;
  } | null>(null);
  const [muted, setMuted] = useState(false);

  const [showSaveModal, setShowSaveModal] = useState(false);

  const profileRef = useRef<Profile | null>(null);
  const gamePanelRef = useRef<HTMLDivElement>(null);
  const saveModalRef = useRef<HTMLDivElement>(null);
  const closeFocusedGame = useCallback(() => setFocusedGame(null), []);
  const closeSaveModal = useCallback(() => setShowSaveModal(false), []);

  useModalFocus(Boolean(focusedGame), gamePanelRef, closeFocusedGame, false);
  useModalFocus(showSaveModal, saveModalRef, closeSaveModal, true);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    let active = true;
    const sync = async () => {
      const [p] = await Promise.all([getCurrentProfile(), loadCatalog()]);
      if (!active) return;
      profileRef.current = p;
      setProfile(p);
      setLoading(false);
    };
    void sync();

    const onSync = () => {
      void sync();
    };
    window.addEventListener("storage", onSync);
    window.addEventListener(PROFILE_UPDATED_EVENT, onSync);
    return () => {
      active = false;
      window.removeEventListener("storage", onSync);
      window.removeEventListener(PROFILE_UPDATED_EVENT, onSync);
    };
  }, []);

  const profileId = profile?.id ?? null;

  useEffect(() => {
    if (!profileId) return;
    return subscribeToProfile(profileId, (synced) => {
      profileRef.current = synced;
      setProfile(synced);
    });
  }, [profileId]);

  const activeCollection = profile ? profile.collection : guestCollection;
  const activeCoins = profile ? profile.coins : guestCoins;

  const handleUpdateCollection = useCallback(async (nextCollection: Record<string, number>) => {
    const current = profileRef.current;
    if (current) {
      const prevCollection = current.collection;
      const allIds = new Set([...Object.keys(prevCollection), ...Object.keys(nextCollection)]);
      const { profile: saved } = await runProfileTransaction(current, (latest) => {
        const merged = { ...latest.collection };
        for (const id of allIds) {
          const delta = (nextCollection[id] ?? 0) - (prevCollection[id] ?? 0);
          if (delta === 0) continue;
          const nextCount = Math.max(0, (merged[id] ?? 0) + delta);
          if (nextCount > 0) merged[id] = nextCount;
          else delete merged[id];
        }
        return { profile: { ...latest, collection: merged }, result: null };
      });
      profileRef.current = saved;
      setProfile(saved);
      window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
    } else {
      setGuestCollection(nextCollection);
    }
  }, []);

  const handleApplyCoinOutcome = useCallback(
    async ({ coinsDelta, rewardCards = [] }: { coinsDelta: number; rewardCards?: Card[] }) => {
      const current = profileRef.current;
      if (current) {
        const { profile: saved } = await runProfileTransaction(current, (latest) => {
          const nextCollection = { ...latest.collection };
          for (const card of rewardCards) {
            nextCollection[card.id] = (nextCollection[card.id] ?? 0) + 1;
          }
          return {
            profile: {
              ...latest,
              coins: clampCoins(latest.coins + coinsDelta),
              collection: nextCollection,
            },
            result: null,
          };
        });
        profileRef.current = saved;
        setProfile(saved);
        window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
        // Une carte jetée puis regagnée au casino réapparaît dans l'album.
        void unhideCards(rewardCards.map((card) => card.id));
      } else {
        setGuestCoins((prev) => clampCoins(prev + coinsDelta));
        if (rewardCards.length > 0) {
          setGuestCollection((prev) => {
            const next = { ...prev };
            for (const card of rewardCards) {
              next[card.id] = (next[card.id] ?? 0) + 1;
            }
            return next;
          });
        }
      }
    },
    [],
  );

  /**
   * Packs gratuits (deck de départ, pack de secours) : accordés uniquement si le deck est vide
   * au moment de la transaction, pour empêcher les réclamations multiples (double clic, plusieurs onglets).
   */
  const claimFreePack = useCallback(
    async (pack: Readonly<Record<string, number>>) => {
      const current = profileRef.current;
      if (!current) {
        if (totalCardsInCollection(guestCollection) > 0) return;
        setGuestCollection({ ...pack });
        casinoAudio.playWin(false);
        return;
      }
      const { profile: saved, result: granted } = await runProfileTransaction(current, (latest) => {
        if (totalCardsInCollection(latest.collection) > 0) {
          return { profile: latest, result: false };
        }
        return { profile: { ...latest, collection: { ...pack } }, result: true };
      });
      profileRef.current = saved;
      setProfile(saved);
      window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
      if (granted) casinoAudio.playWin(false);
    },
    [guestCollection],
  );

  const handleClaimStarter = useCallback(() => {
    void claimFreePack(STARTER_DECK_COLLECTION);
  }, [claimFreePack]);

  const handleClaimRescue = useCallback(() => {
    void claimFreePack(RESCUE_PACK);
  }, [claimFreePack]);

  const toggleAudio = () => {
    const next = !muted;
    setMuted(next);
    casinoAudio.setMuted(next);
    if (!next) casinoAudio.playClick();
  };

  const handleTeleport = (target: CasinoGameId | "overview") => {
    casinoAudio.playClick();
    setFocusedGame(null);
    setTeleportRequest((prev) => ({ target, seq: (prev?.seq ?? 0) + 1 }));
  };

  const handleSlotSpinChange = useCallback((isSpinning: boolean) => {
    setSpinningGame(isSpinning ? "slot" : null);
  }, []);

  const handleRouletteSpinChange = useCallback((isSpinning: boolean) => {
    setSpinningGame(isSpinning ? "roulette" : null);
  }, []);

  if (loading) {
    return (
      <div className="page-container">
        <div className="museum-panel tw:mx-auto tw:flex tw:max-w-xl tw:flex-col tw:items-center tw:gap-4 tw:p-10">
          <div
            className="tw:h-10 tw:w-10 tw:animate-spin tw:rounded-full tw:border-4 tw:border-[var(--color-museum-border)] tw:border-t-[var(--color-museum-accent-light)]"
            aria-hidden="true"
          />
          <p className="tw:text-sm tw:text-[var(--color-museum-muted)]">
            Chargement de la salle de Casino 3D…
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>Casino 3D des Cartes — Musée des réussites de l&apos;Humanité</title>
      </Helmet>

      <section
        aria-label="Salle de Casino 3D interactive"
        className="tw:relative tw:flex tw:h-[calc(100dvh-var(--header-height))] tw:min-h-[620px] tw:w-full tw:flex-col tw:overflow-hidden tw:bg-[#070913]"
      >
        {/* Environnement 3D Three.js à la 1ère personne */}
        <div className="tw:absolute tw:inset-0 tw:z-0">
          <CasinoScene3D
            focusedGame={focusedGame}
            onSelectGame={(g) => {
              casinoAudio.playClick();
              setFocusedGame(g);
            }}
            onNearGameChange={setNearGame}
            teleportRequest={teleportRequest}
            spinningGame={spinningGame}
          />
        </div>

        {/* HUD Supérieur (Navigation rapide + Son + Solde coins) */}
        <div className="tw:pointer-events-none tw:relative tw:z-20 tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2 tw:p-3 sm:tw:p-4">
          <div
            data-henri-target="casino-nav"
            className="tw:pointer-events-auto tw:flex tw:flex-wrap tw:items-center tw:gap-1.5 tw:rounded-2xl tw:border tw:border-amber-500/35 tw:bg-slate-950/85 tw:p-1.5 tw:backdrop-blur-md"
          >
            <button
              type="button"
              onClick={() => handleTeleport("overview")}
              className={`tw:rounded-xl tw:px-3 tw:py-1.5 tw:text-xs tw:font-bold tw:transition-colors ${
                focusedGame === null
                  ? "tw:bg-amber-500 tw:text-slate-950"
                  : "tw:text-slate-200 hover:tw:bg-white/10"
              }`}
            >
              🏛️ Vue Salle
            </button>
            <button
              type="button"
              onClick={() => setFocusedGame("slot")}
              className={`tw:rounded-xl tw:px-3 tw:py-1.5 tw:text-xs tw:font-bold tw:transition-colors ${
                focusedGame === "slot"
                  ? "tw:bg-amber-500 tw:text-slate-950"
                  : "tw:text-amber-200 hover:tw:bg-amber-500/20"
              }`}
            >
              🎰 Machine à sous
            </button>
            <button
              type="button"
              onClick={() => setFocusedGame("blackjack")}
              className={`tw:rounded-xl tw:px-3 tw:py-1.5 tw:text-xs tw:font-bold tw:transition-colors ${
                focusedGame === "blackjack"
                  ? "tw:bg-emerald-400 tw:text-slate-950"
                  : "tw:text-emerald-200 hover:tw:bg-emerald-500/20"
              }`}
            >
              🃏 Blackjack
            </button>
            <button
              type="button"
              onClick={() => setFocusedGame("roulette")}
              className={`tw:rounded-xl tw:px-3 tw:py-1.5 tw:text-xs tw:font-bold tw:transition-colors ${
                focusedGame === "roulette"
                  ? "tw:bg-rose-400 tw:text-slate-950"
                  : "tw:text-rose-200 hover:tw:bg-rose-500/20"
              }`}
            >
              🎡 Roulette 00
            </button>
          </div>

          <div className="tw:pointer-events-auto tw:flex tw:flex-wrap tw:items-center tw:gap-2">
            <span className="tw:hidden lg:tw:inline-flex tw:items-center tw:rounded-full tw:border tw:border-white/15 tw:bg-slate-950/80 tw:px-3 tw:py-1.5 tw:text-[11px] tw:font-medium tw:text-slate-300 tw:backdrop-blur-md">
              ZQSD / Flèches : marcher · Glisser souris : regarder · Clic : avancer ou jouer
            </span>

            <span
              className="tw:inline-flex tw:shrink-0 tw:whitespace-nowrap tw:items-center tw:gap-1.5 tw:rounded-full tw:border tw:border-amber-400/50 tw:bg-slate-950/85 tw:px-3 tw:py-1.5 tw:text-xs tw:font-extrabold tw:text-amber-200 tw:tabular-nums tw:backdrop-blur-md"
              title={`Solde : ${formatCoins(activeCoins)} coins`}
            >
              <span aria-hidden="true">🪙</span>
              <span>{formatBadgeCoins(activeCoins)} coins</span>
            </span>

            {!profile ? (
              <button
                type="button"
                onClick={() => setShowSaveModal(true)}
                className="tw:rounded-full tw:border tw:border-sky-400/50 tw:bg-sky-500/20 tw:px-3 tw:py-1.5 tw:text-xs tw:font-bold tw:text-sky-200 tw:backdrop-blur-md hover:tw:bg-sky-500/30"
              >
                Mode Démo · Sauvegarder mon deck
              </button>
            ) : totalCardsInCollection(profile.collection) === 0 ? (
              <button
                type="button"
                onClick={handleClaimStarter}
                className="tw:rounded-full tw:border tw:border-amber-400/60 tw:bg-amber-500/25 tw:px-3 tw:py-1.5 tw:text-xs tw:font-bold tw:text-amber-200 tw:backdrop-blur-md hover:tw:bg-amber-500/35"
              >
                🎁 Recevoir Deck de départ (12 cartes)
              </button>
            ) : null}

            <button
              type="button"
              onClick={toggleAudio}
              aria-pressed={!muted}
              className="tw:rounded-full tw:border tw:border-white/15 tw:bg-slate-950/85 tw:px-3 tw:py-1.5 tw:text-xs tw:font-bold tw:text-white tw:backdrop-blur-md hover:tw:border-amber-400/60"
            >
              {muted ? "🔇 Muet" : "🔊 Son actif"}
            </button>
          </div>
        </div>

        {/* Annonce lecteur d'écran sur la zone active */}
        <div className="tw:sr-only" aria-live="polite">
          {focusedGame
            ? `${GAME_LABELS[focusedGame]} ouvert. Appuyez sur Échap pour revenir dans la salle.`
            : nearGame
              ? `Vous êtes devant ${GAME_LABELS[nearGame]}. Appuyez sur E ou activez le bouton pour jouer.`
              : ""}
        </div>

        {/* Invite de proximité lorsqu'on s'approche d'un jeu en vue 1ère personne */}
        {!focusedGame && nearGame && (
          <div className="tw:pointer-events-none tw:relative tw:z-20 tw:mt-auto tw:mb-3 tw:flex tw:justify-center">
            <button
              type="button"
              onClick={() => setFocusedGame(nearGame)}
              className="tw:pointer-events-auto tw:animate-bounce tw:rounded-full tw:border-2 tw:border-amber-300 tw:bg-slate-950/90 tw:px-5 tw:py-2.5 tw:text-sm tw:font-extrabold tw:text-amber-200 tw:shadow-[0_0_25px_rgba(245,158,11,0.45)]"
            >
              Jouer à {GAME_LABELS[nearGame]} (Touche E ou Clic)
            </button>
          </div>
        )}

        {/* Panneau interactif rapproché du mini-jeu sélectionné */}
        {focusedGame && (
          <div
            ref={gamePanelRef}
            tabIndex={-1}
            className="tw:relative tw:z-30 tw:mx-auto tw:my-2 tw:flex-1 tw:w-full tw:max-w-4xl tw:overflow-y-auto tw:px-3 sm:tw:px-4 tw:focus:outline-none"
            role="dialog"
            aria-modal="true"
            aria-label={GAME_LABELS[focusedGame]}
          >
            <div className="tw:rounded-2xl tw:border tw:border-amber-400/45 tw:bg-slate-950/92 tw:p-4 tw:shadow-2xl tw:backdrop-blur-xl sm:tw:p-6">
              {focusedGame === "slot" && (
                <SlotMachineGame
                  coins={activeCoins}
                  onApplyCoinOutcome={(outcome) => void handleApplyCoinOutcome(outcome)}
                  onSpinStateChange={handleSlotSpinChange}
                  onClose={() => setFocusedGame(null)}
                />
              )}
              {focusedGame === "blackjack" && (
                <BlackjackGame
                  collection={activeCollection}
                  onUpdateCollection={(next) => void handleUpdateCollection(next)}
                  onRequestRescuePack={handleClaimRescue}
                  onClose={() => setFocusedGame(null)}
                />
              )}
              {focusedGame === "roulette" && (
                <AmericanRouletteGame
                  coins={activeCoins}
                  onApplyCoinOutcome={(outcome) => void handleApplyCoinOutcome(outcome)}
                  onSpinStateChange={handleRouletteSpinChange}
                  onClose={() => setFocusedGame(null)}
                />
              )}
            </div>
          </div>
        )}

        {/* HUD Inférieur : Inventaire / Deck du joueur */}
        <div className="tw:pointer-events-none tw:relative tw:z-20 tw:mt-auto tw:p-3 sm:tw:p-4">
          <DeckHud collection={activeCollection} onResetOrClaimPack={handleClaimRescue} />
        </div>

        {/* Modale de connexion pour sauvegarder sa progression */}
        {showSaveModal && (
          <div
            className="tw:fixed tw:inset-0 tw:z-50 tw:flex tw:items-center tw:justify-center tw:bg-black/75 tw:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Sauvegarder votre deck de casino"
            onClick={() => setShowSaveModal(false)}
          >
            <div
              ref={saveModalRef}
              tabIndex={-1}
              onClick={(e) => e.stopPropagation()}
              className="museum-panel tw:w-full tw:max-w-md tw:border-amber-400/40 tw:p-6 tw:focus:outline-none"
            >
              <h2 className="tw:text-lg tw:font-extrabold tw:text-white">Mode Démo · Connexion requise</h2>
              <p className="tw:mt-2 tw:text-sm tw:text-slate-300">
                Vous jouez actuellement en mode démonstration avec un deck temporaire. Connectez-vous
                ou créez un compte pour conserver votre collection de cartes et vos coins.
              </p>

              <div className="tw:mt-5 tw:flex tw:flex-wrap tw:justify-end tw:gap-2">
                <button type="button" onClick={() => setShowSaveModal(false)} className="btn btn-ghost">
                  Fermer
                </button>
                <Link
                  to="/inscription"
                  state={{ from: "/casino" }}
                  className="btn btn-secondary"
                >
                  Créer un compte
                </Link>
                <Link
                  to="/login"
                  state={{ from: "/casino" }}
                  className="btn btn-primary"
                >
                  Se connecter
                </Link>
              </div>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
