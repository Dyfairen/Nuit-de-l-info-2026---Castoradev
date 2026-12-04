import { useState, type FormEvent } from "react";
import { authErrorMessage } from "../../auth/authErrors";
import { TOTAL_CARDS_COUNT } from "../../data/catalogMeta";
import { collectionStats, formatCoins, type Profile } from "../../store/profile";
import { deleteProfile, getAccountAuthInfo } from "../../store/profileRepo";
import FormAlert from "./FormAlert";
import PasswordInput from "./PasswordInput";

interface DeleteAccountPanelProps {
  profile: Profile;
  onCancel?: () => void;
  onDeleted: (deletedPseudo: string) => void;
  idPrefix?: string;
}

/**
 * Formulaire de suppression définitive de compte avec validation multiple :
 * - confirmation textuelle du pseudo exact,
 * - validation du mot de passe (ou re-authentification Google),
 * - case à cocher de consentement irréversible.
 */
export default function DeleteAccountPanel({
  profile,
  onCancel,
  onDeleted,
  idPrefix = "delete-account",
}: DeleteAccountPanelProps) {
  const authInfo = getAccountAuthInfo();
  const stats = collectionStats(profile, TOTAL_CARDS_COUNT);

  const [pseudoConfirm, setPseudoConfirm] = useState("");
  const [password, setPassword] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const pseudoMatches = pseudoConfirm.trim() === profile.pseudo;
  const passwordValid = !authInfo.requiresPassword || password.length > 0;
  const canSubmit = pseudoMatches && passwordValid && acknowledged && !isDeleting;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);

    if (!pseudoMatches) {
      setErrorMsg(`Veuillez saisir exactement votre pseudo « ${profile.pseudo} » pour confirmer.`);
      return;
    }
    if (authInfo.requiresPassword && !password) {
      setErrorMsg("Veuillez saisir votre mot de passe actuel.");
      return;
    }
    if (!acknowledged) {
      setErrorMsg("Veuillez cocher la case confirmant le caractère définitif de la suppression.");
      return;
    }

    setIsDeleting(true);
    try {
      const deletedPseudo = profile.pseudo;
      await deleteProfile(profile.id, { password: password || undefined });
      onDeleted(deletedPseudo);
    } catch (err) {
      const msg = authErrorMessage(err, "delete");
      setErrorMsg(msg ?? "Suppression annulée.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} noValidate className="tw:space-y-4">
      <div className="tw:rounded-xl tw:border tw:border-[var(--color-museum-crimson)]/40 tw:bg-[var(--color-museum-crimson)]/10 tw:p-3.5 tw:text-xs tw:text-[#fecaca]">
        <p className="tw:font-bold tw:text-white">Attention : action irréversible</p>
        <p className="tw:mt-1 tw:leading-relaxed">
          La suppression effacera définitivement votre compte (
          <strong className="tw:text-white">{authInfo.email ?? profile.pseudo}</strong>), votre solde
          de <strong className="tw:text-white">{formatCoins(profile.coins)} coins</strong> et toute votre
          collection (<strong className="tw:text-white">{stats.decouvertes}</strong> modèles /{" "}
          <strong className="tw:text-white">{stats.totalExemplaires}</strong> exemplaires).
        </p>
      </div>

      {errorMsg && <FormAlert tone="error">{errorMsg}</FormAlert>}

      <div>
        <label htmlFor={`${idPrefix}-pseudo`} className="form-label">
          Saisissez <strong className="tw:text-white">{profile.pseudo}</strong> pour confirmer
        </label>
        <input
          id={`${idPrefix}-pseudo`}
          type="text"
          value={pseudoConfirm}
          onChange={(e) => setPseudoConfirm(e.target.value)}
          placeholder={profile.pseudo}
          autoComplete="off"
          aria-invalid={pseudoConfirm.length > 0 && !pseudoMatches}
          className="form-input"
          disabled={isDeleting}
        />
      </div>

      {authInfo.requiresPassword ? (
        <div>
          <label htmlFor={`${idPrefix}-password`} className="form-label">
            Mot de passe actuel
          </label>
          <PasswordInput
            id={`${idPrefix}-password`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Votre mot de passe"
            autoComplete="current-password"
            disabled={isDeleting}
          />
        </div>
      ) : authInfo.provider === "google" ? (
        <p className="tw:rounded-lg tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/70 tw:p-3 tw:text-xs tw:text-[var(--color-museum-muted)]">
          Compte connecté via Google : une fenêtre de vérification Google s&apos;ouvrira pour
          valider la suppression.
        </p>
      ) : null}

      <label className="tw:flex tw:cursor-pointer tw:items-start tw:gap-2.5 tw:text-xs tw:text-[var(--color-museum-text)]">
        <input
          type="checkbox"
          className="form-checkbox tw:mt-0.5"
          checked={acknowledged}
          onChange={(e) => setAcknowledged(e.target.checked)}
          disabled={isDeleting}
        />
        <span>
          Je comprends que la suppression de mon compte, de mes coins et de ma collection est
          définitive et ne pourra pas être annulée.
        </span>
      </label>

      <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-end tw:gap-2.5 tw:pt-1">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="btn btn-secondary tw:text-xs"
          >
            Annuler
          </button>
        )}
        <button
          type="submit"
          disabled={!canSubmit}
          className="btn btn-danger tw:text-xs"
        >
          {isDeleting ? "Suppression en cours…" : "Supprimer définitivement mon compte"}
        </button>
      </div>
    </form>
  );
}
