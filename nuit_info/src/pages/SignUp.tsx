import { useState, type FormEvent } from "react";
import { Helmet } from "react-helmet-async";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { authErrorMessage } from "../auth/authErrors";
import { signInWithGoogle, signUpWithEmail } from "../auth/authService";
import { PASSWORD_MAX_LENGTH, PASSWORD_RULES, safeRedirectPath, validateEmail, validatePassword } from "../auth/validation";
import AuthCard from "../components/auth/AuthCard";
import FormAlert from "../components/auth/FormAlert";
import GoogleButton from "../components/auth/GoogleButton";
import PasswordInput from "../components/auth/PasswordInput";
import { validatePseudo } from "../store/profileRepo";

type FieldErrors = Partial<Record<"pseudo" | "email" | "password" | "confirm" | "consent", string>>;

export default function SignUp() {
  const { user, loading, configured } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const redirectTo = safeRedirectPath((location.state as { from?: unknown } | null)?.from);

  const [pseudo, setPseudo] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [createdEmail, setCreatedEmail] = useState<string | null>(null);

  // Déjà connecté (et pas en train de voir la confirmation d'inscription) : on repart.
  if (!loading && user && !submitting && !createdEmail) {
    return <Navigate to={redirectTo} replace />;
  }

  const validate = (): FieldErrors => {
    const errors: FieldErrors = {};
    const pseudoError = validatePseudo(pseudo);
    if (pseudoError) errors.pseudo = pseudoError;
    const emailError = validateEmail(email);
    if (emailError) errors.email = emailError;
    const passwordError = validatePassword(password);
    if (passwordError) errors.password = passwordError;
    if (confirm !== password) errors.confirm = "Les deux mots de passe ne correspondent pas.";
    if (!consent) errors.consent = "Vous devez accepter les conditions pour créer un compte.";
    return errors;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      const firstInvalid = Object.keys(errors)[0];
      document.getElementById(`signup-${firstInvalid}`)?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const created = await signUpWithEmail(pseudo, email, password);
      setCreatedEmail(created.email);
      setPassword("");
      setConfirm("");
    } catch (err) {
      setError(authErrorMessage(err, "signup"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    if (submitting) return;
    if (!consent) {
      setFieldErrors({ consent: "Vous devez accepter les conditions pour créer un compte." });
      document.getElementById("signup-consent")?.focus();
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle(false);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(authErrorMessage(err, "google"));
    } finally {
      setSubmitting(false);
    }
  };

  if (createdEmail) {
    return (
      <>
        <Helmet>
          <title>Compte créé — Owl Ways Thinking</title>
        </Helmet>
        <AuthCard title="Bienvenue !" subtitle="Votre compte a bien été créé.">
          <div className="tw:flex tw:flex-col tw:gap-4">
            <FormAlert tone="success">
              Un e-mail de vérification a été envoyé à <strong>{createdEmail}</strong>. Cliquez sur le lien
              qu&apos;il contient pour confirmer votre adresse.
            </FormAlert>
            <button type="button" className="btn btn-primary tw:w-full" onClick={() => navigate(redirectTo, { replace: true })}>
              Commencer l&apos;exploration
            </button>
          </div>
        </AuthCard>
      </>
    );
  }

  const describe = (field: keyof FieldErrors, extra?: string) =>
    [fieldErrors[field] ? `signup-${field}-error` : null, extra].filter(Boolean).join(" ") || undefined;

  return (
    <>
      <Helmet>
        <title>Créer un compte — Owl Ways Thinking</title>
        <meta name="robots" content="noindex" />
      </Helmet>

      <AuthCard
        title="Créer un compte"
        subtitle="Rejoignez le musée et commencez votre collection."
        footer={
          <>
            Déjà inscrit ?{" "}
            <Link to="/login" state={location.state} className="form-link">
              Se connecter
            </Link>
          </>
        }
      >
        {!configured && (
          <div className="tw:mb-4">
            <FormAlert tone="info">
              L&apos;authentification n&apos;est pas encore configurée : renseignez les variables
              <code className="tw:mx-1">VITE_FIREBASE_*</code> dans le fichier <code>.env</code>.
            </FormAlert>
          </div>
        )}

        <form noValidate onSubmit={(e) => void handleSubmit(e)} className="tw:flex tw:flex-col tw:gap-4" aria-busy={submitting}>
          {error && <FormAlert tone="error">{error}</FormAlert>}

          <div>
            <label htmlFor="signup-pseudo" className="form-label">
              Pseudo
            </label>
            <input
              id="signup-pseudo"
              type="text"
              autoComplete="nickname"
              minLength={3}
              maxLength={20}
              required
              value={pseudo}
              onChange={(e) => setPseudo(e.target.value)}
              aria-invalid={fieldErrors.pseudo ? true : undefined}
              aria-describedby={describe("pseudo", "signup-pseudo-hint")}
              className="form-input"
              placeholder="Chouette_Savante"
            />
            <p id="signup-pseudo-hint" className="tw:mt-1 tw:text-xs tw:text-[var(--color-museum-muted)]">
              3 à 20 caractères : lettres, chiffres, « - » et « _ ».
            </p>
            {fieldErrors.pseudo && (
              <p id="signup-pseudo-error" className="form-error">
                {fieldErrors.pseudo}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="signup-email" className="form-label">
              Adresse e-mail
            </label>
            <input
              id="signup-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={254}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={fieldErrors.email ? true : undefined}
              aria-describedby={describe("email")}
              className="form-input"
              placeholder="vous@exemple.fr"
            />
            {fieldErrors.email && (
              <p id="signup-email-error" className="form-error">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="signup-password" className="form-label">
              Mot de passe
            </label>
            <PasswordInput
              id="signup-password"
              autoComplete="new-password"
              maxLength={PASSWORD_MAX_LENGTH}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={fieldErrors.password ? true : undefined}
              aria-describedby={describe("password", "signup-password-rules")}
            />
            <ul id="signup-password-rules" className="tw:mt-2 tw:grid tw:grid-cols-1 tw:gap-1 tw:p-0 tw:list-none tw:text-xs tw:sm:grid-cols-2">
              {PASSWORD_RULES.map((rule) => {
                const ok = rule.test(password);
                return (
                  <li
                    key={rule.id}
                    className={`tw:flex tw:items-center tw:gap-1.5 ${ok ? "tw:text-[var(--color-museum-emerald)]" : "tw:text-[var(--color-museum-muted)]"}`}
                  >
                    <span aria-hidden="true">{ok ? "✓" : "○"}</span>
                    {rule.label}
                    <span className="tw:sr-only">{ok ? " : respecté" : " : non respecté"}</span>
                  </li>
                );
              })}
            </ul>
            {fieldErrors.password && (
              <p id="signup-password-error" className="form-error">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="signup-confirm" className="form-label">
              Confirmer le mot de passe
            </label>
            <PasswordInput
              id="signup-confirm"
              autoComplete="new-password"
              maxLength={PASSWORD_MAX_LENGTH}
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              aria-invalid={fieldErrors.confirm ? true : undefined}
              aria-describedby={describe("confirm")}
            />
            {fieldErrors.confirm && (
              <p id="signup-confirm-error" className="form-error">
                {fieldErrors.confirm}
              </p>
            )}
          </div>

          <div>
            <label className="tw:flex tw:items-start tw:gap-2.5 tw:text-sm tw:cursor-pointer">
              <input
                id="signup-consent"
                data-henri-target="signup-consent"
                type="checkbox"
                className="form-checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                aria-invalid={fieldErrors.consent ? true : undefined}
                aria-describedby={describe("consent")}
              />
              <span>
                J&apos;ai lu les{" "}
                <Link to="/mentions-legales" className="form-link" target="_blank" rel="noopener noreferrer">
                  mentions légales
                </Link>{" "}
                et la{" "}
                <Link to="/confidentialite" className="form-link" target="_blank" rel="noopener noreferrer">
                  politique de confidentialité
                </Link>{" "}
                : mon e-mail et ma collection sont traités par Firebase (Google) uniquement pour gérer mon
                compte de jeu.
              </span>
            </label>
            {fieldErrors.consent && (
              <p id="signup-consent-error" className="form-error">
                {fieldErrors.consent}
              </p>
            )}
          </div>

          <button type="submit" className="btn btn-primary tw:w-full" disabled={submitting || !configured}>
            {submitting ? "Création du compte…" : "Créer mon compte"}
          </button>
        </form>

        <div className="auth-divider">ou</div>
        <GoogleButton onClick={() => void handleGoogle()} disabled={submitting || !configured} label="S'inscrire avec Google" />
      </AuthCard>
    </>
  );
}
