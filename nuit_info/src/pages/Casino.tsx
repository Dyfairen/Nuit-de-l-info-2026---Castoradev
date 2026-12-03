import { useCallback, useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { PROFILE_UPDATED_EVENT } from "../components/Header";
import { AmericanRouletteGame } from "../components/casino/AmericanRouletteGame";
import { BlackjackGame } from "../components/casino/BlackjackGame";
import CasinoScene3D from "../components/casino/CasinoScene3D";
import { DeckHud } from "../components/casino/DeckHud";
import { SlotMachineGame } from "../components/casino/SlotMachineGame";
import { STARTER_DECK_COLLECTION } from "../data/cards";
import type { CasinoGameId } from "../data/types";
import type { Profile } from "../store/profile";
import { getCurrentProfile, login, saveProfile } from "../store/profileRepo";
import { casinoAudio } from "../utils/casinoAudio";
import { totalCardsInCollection } from "../utils/casinoRewards";

const GAME_LABELS: Record<CasinoGameId, string> = {
  slot: "Machine à sous",
  blackjack: "Table de Blackjack",
  roulette: "Roulette Américaine (00)",
};

const RESCUE_PACK: Readonly<Record<string, number>> = {
  "smartphone-tactile": 2,
  "lhc-demarrage": 1,
  "kepler-lancement": 1,
  "curiosity-mars": 1,
  "james-webb": 1,
};

export default function Casino() {
  const [profile, setProfile] = useState<Profile | null>(null);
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

  // Formulaire rapide optionnel pour sauvegarder sa session locale si aucun profil connecté
  const [pseudoInput, setPseudoInput] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);

  useEffect(() => {
    let active = true;
    const sync = async () => {
      const p = await getCurrentProfile();
      if (!active) return;
      setProfile(p);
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

  // Touche Échap pour quitter une table de jeu et revenir dans la salle 3D
  useEffect(() => {
    if (!focusedGame) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFocusedGame(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusedGame]);

  const activeCollection = profile ? profile.collection : guestCollection;

  const handleUpdateCollection = useCallback(
    async (nextCollection: Record<string, number>) => {
      if (profile) {
        const updated: Profile = { ...profile, collection: nextCollection };
        setProfile(updated);
        await saveProfile(updated);
        window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
      } else {
        setGuestCollection(nextCollection);
      }
    },
    [profile]
  );

  const handleClaimStarter = useCallback(() => {
    const merged: Record<string, number> = { ...activeCollection };
    for (const [id, count] of Object.entries(STARTER_DECK_COLLECTION)) {
      merged[id] = (merged[id] ?? 0) + count;
    }
    casinoAudio.playWin(false);
    void handleUpdateCollection(merged);
  }, [activeCollection, handleUpdateCollection]);

  const handleClaimRescue = useCallback(() => {
    const merged: Record<string, number> = { ...activeCollection };
    for (const [id, count] of Object.entries(RESCUE_PACK)) {
      merged[id] = (merged[id] ?? 0) + count;
    }
    casinoAudio.playWin(false);
    void handleUpdateCollection(merged);
  }, [activeCollection, handleUpdateCollection]);

  const handleSaveGuestProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const created = await login(pseudoInput);
      const merged = { ...created.collection };
      for (const [id, count] of Object.entries(guestCollection)) {
        merged[id] = Math.max(merged[id] ?? 0, count);
      }
      const saved = await saveProfile({ ...created, collection: merged });
      setProfile(saved);
      setShowSaveModal(false);
      setPseudoInput("");
      window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Pseudo invalide.");
    }
  };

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

        {/* HUD Supérieur (Navigation rapide + Son + Statut profil) */}
        <div className="tw:pointer-events-none tw:relative tw:z-20 tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2 tw:p-3 sm:tw:p-4">
          <div className="tw:pointer-events-auto tw:flex tw:flex-wrap tw:items-center tw:gap-1.5 tw:rounded-2xl tw:border tw:border-amber-500/35 tw:bg-slate-950/85 tw:p-1.5 tw:backdrop-blur-md">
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
            className="tw:relative tw:z-30 tw:mx-auto tw:my-2 tw:flex-1 tw:w-full tw:max-w-4xl tw:overflow-y-auto tw:px-3 sm:tw:px-4"
            role="dialog"
            aria-modal="true"
            aria-label={GAME_LABELS[focusedGame]}
          >
            <div className="tw:rounded-2xl tw:border tw:border-amber-400/45 tw:bg-slate-950/92 tw:p-4 tw:shadow-2xl tw:backdrop-blur-xl sm:tw:p-6">
              {focusedGame === "slot" && (
                <SlotMachineGame
                  collection={activeCollection}
                  onUpdateCollection={(next) => void handleUpdateCollection(next)}
                  onRequestRescuePack={handleClaimRescue}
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
                  collection={activeCollection}
                  onUpdateCollection={(next) => void handleUpdateCollection(next)}
                  onRequestRescuePack={handleClaimRescue}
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

        {/* Modale de sauvegarde rapide en localStorage (mode démo -> profil persisté) */}
        {showSaveModal && (
          <div
            className="tw:fixed tw:inset-0 tw:z-50 tw:flex tw:items-center tw:justify-center tw:bg-black/75 tw:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Sauvegarder votre deck de casino"
            onClick={() => setShowSaveModal(false)}
          >
            <form
              onSubmit={(e) => void handleSaveGuestProfile(e)}
              onClick={(e) => e.stopPropagation()}
              className="museum-panel tw:w-full tw:max-w-md tw:border-amber-400/40 tw:p-6"
            >
              <h2 className="tw:text-lg tw:font-extrabold tw:text-white">Sauvegarder votre deck localement</h2>
              <p className="tw:mt-1 tw:text-xs tw:text-slate-300">
                Choisissez un pseudo pour enregistrer vos cartes gagnées dans votre navigateur (stockage 100 % local, sans serveur externe).
              </p>

              <label htmlFor="casino-pseudo" className="form-label tw:mt-4">
                Pseudo joueur
              </label>
              <input
                id="casino-pseudo"
                type="text"
                value={pseudoInput}
                onChange={(e) => setPseudoInput(e.target.value)}
                placeholder="Ex. CastorRoyal"
                className="form-input"
                autoFocus
              />
              {authError && <p className="form-error">{authError}</p>}

              <div className="tw:mt-5 tw:flex tw:justify-end tw:gap-2">
                <button type="button" onClick={() => setShowSaveModal(false)} className="btn btn-ghost">
                  Annuler
                </button>
                <button type="submit" className="btn btn-primary">
                  Enregistrer mon profil
                </button>
              </div>
            </form>
          </div>
        )}
      </section>
    </>
  );
}
