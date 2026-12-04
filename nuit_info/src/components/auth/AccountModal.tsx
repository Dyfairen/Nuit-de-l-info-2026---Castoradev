import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { CARDS } from "../../data/cards";
import { collectionStats, formatCoins, type Profile } from "../../store/profile";
import { getAccountAuthInfo } from "../../store/profileRepo";
import DeleteAccountPanel from "./DeleteAccountPanel";

interface AccountModalProps {
  profile: Profile;
  onClose: () => void;
  onDeleted: (deletedPseudo: string) => void;
}

/** Modale de gestion du compte (résumé du profil + suppression sécurisée avec validation). */
export default function AccountModal({ profile, onClose, onDeleted }: AccountModalProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const authInfo = getAccountAuthInfo();
  const stats = collectionStats(profile, CARDS.length);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const modalContent = (
    <div
      className="tw:fixed tw:inset-0 tw:z-[100] tw:flex tw:items-center tw:justify-center tw:overflow-y-auto tw:bg-black/75 tw:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Gestion du compte"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="museum-panel tw:my-auto tw:w-full tw:max-w-md tw:p-6"
      >
        <div className="tw:flex tw:items-start tw:justify-between tw:gap-3">
          <div>
            <span className="tw:text-[11px] tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-accent-light)]">
              Mon compte
            </span>
            <h2 className="tw:mt-1 tw:text-xl tw:font-extrabold tw:text-white">{profile.pseudo}</h2>
            {authInfo.email && (
              <p className="tw:text-xs tw:text-[var(--color-museum-muted)]">{authInfo.email}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre de compte"
            className="btn btn-ghost tw:min-h-8 tw:px-2.5 tw:py-1 tw:text-xs"
          >
            ✕
          </button>
        </div>

        <div className="tw:mt-4 tw:grid tw:grid-cols-2 tw:gap-2 tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/70 tw:p-3 tw:text-center tw:sm:grid-cols-3">
          <div className="tw:col-span-2 tw:sm:col-span-1">
            <p className="tw:text-[11px] tw:text-[var(--color-museum-muted)]">Coins</p>
            <p className="tw:text-sm tw:font-bold tw:text-[var(--color-museum-accent-light)] tw:tabular-nums">
              {formatCoins(profile.coins)}
            </p>
          </div>
          <div>
            <p className="tw:text-[11px] tw:text-[var(--color-museum-muted)]">Cartes</p>
            <p className="tw:text-sm tw:font-bold tw:text-white tw:tabular-nums">
              {stats.decouvertes} / {stats.total}
            </p>
          </div>
          <div>
            <p className="tw:text-[11px] tw:text-[var(--color-museum-muted)]">Doublons</p>
            <p className="tw:text-sm tw:font-bold tw:text-amber-300 tw:tabular-nums">
              {stats.doublons}
            </p>
          </div>
        </div>

        <div className="tw:mt-5 tw:border-t tw:border-[var(--color-museum-border)] tw:pt-5">
          {!confirmingDelete ? (
            <div className="tw:space-y-3">
              <p className="tw:text-xs tw:text-[var(--color-museum-muted)]">
                Conformément au RGPD, vous pouvez demander la suppression complète de votre compte,
                de vos coins et de votre collection à tout moment.{" "}
                <Link
                  to="/mentions-legales#donnees"
                  onClick={onClose}
                  className="tw:font-semibold tw:text-[var(--color-museum-accent-light)] tw:underline"
                >
                  En savoir plus
                </Link>
                .
              </p>
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="btn btn-danger tw:w-full tw:text-xs"
              >
                Supprimer mon compte
              </button>
            </div>
          ) : (
            <DeleteAccountPanel
              profile={profile}
              idPrefix="modal-delete"
              onCancel={() => setConfirmingDelete(false)}
              onDeleted={onDeleted}
            />
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
