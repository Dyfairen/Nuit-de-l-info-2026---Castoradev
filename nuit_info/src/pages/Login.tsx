import { useState, type FormEvent } from "react";
import { Helmet } from "react-helmet-async";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { authErrorMessage } from "../auth/authErrors";
import { requestPasswordReset, signInWithEmail, signInWithGoogle } from "../auth/authService";
import { findDevAccountByCredentials } from "../auth/devAccounts";
import { safeRedirectPath, validateEmail } from "../auth/validation";
import AuthCard from "../components/auth/AuthCard";
import FormAlert from "../components/auth/FormAlert";
import GoogleButton from "../components/auth/GoogleButton";
import PasswordInput from "../components/auth/PasswordInput";

type Mode = "login" | "reset";

export default function Login() {
  const { user, loading, configured } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const redirectTo = safeRedirectPath((location.state as { from?: unknown } | null)?.from);

  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  if (!loading && user && !submitting) {
    return <Navigate to={redirectTo} replace />;
  }

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setEmailError(null);
    setResetSent(false);
    setPassword("");
  };

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    const devMatch = findDevAccountByCredentials(email, password);
    if (!devMatch) {
      const invalidEmail = validateEmail(email);
      setEmailError(invalidEmail);
      if (invalidEmail || !password) {
        if (!password && !invalidEmail) setError("Saisissez votre mot de passe.");
        return;
      }
    } else {
      setEmailError(null);
    }

    setSubmitting(true);
    try {
      await signInWithEmail(email, password, remember);
      setPassword("");
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(authErrorMessage(err, "login"));
      setPassword("");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle(remember);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(authErrorMessage(err, "google"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    const invalidEmail = validateEmail(email);
    setEmailError(invalidEmail);
    if (invalidEmail) return;

    setSubmitting(true);
    try {
      await requestPasswordReset(email);
      setResetSent(true);
    } catch (err) {
      setError(authErrorMessage(err, "reset"));
    } finally {
      setSubmitting(false);
    }
  };

  const emailField = (
    <div>
      <label htmlFor="login-email" className="form-label">
        Adresse e-mail
      </label>
      <input
        id="login-email"
        type={import.meta.env.DEV && mode === "login" ? "text" : "email"}
        inputMode="email"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={254}
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        aria-invalid={emailError ? true : undefined}
        aria-describedby={emailError ? "login-email-error" : undefined}
        className="form-input"
        placeholder="vous@exemple.fr"
      />
      {emailError && (
        <p id="login-email-error" className="form-error">
          {emailError}
        </p>
      )}
    </div>
  );

  return (
    <>
      <Helmet>
        <title>{mode === "login" ? "Connexion" : "Mot de passe oublié"} — Owl Ways Thinking</title>
        <meta name="robots" content="noindex" />
      </Helmet>

      {mode === "login" ? (
        <AuthCard
          title="Connexion"
          subtitle="Retrouvez votre collection et vos coins."
          footer={
            <>
              Pas encore de compte ?{" "}
              <Link to="/inscription" state={location.state} className="form-link">
                Créer un compte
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

          <form noValidate onSubmit={(e) => void handleLogin(e)} className="tw:flex tw:flex-col tw:gap-4" aria-busy={submitting}>
            {error && <FormAlert tone="error">{error}</FormAlert>}

            {emailField}

            <div>
              <div className="tw:flex tw:items-baseline tw:justify-between tw:gap-2">
                <label htmlFor="login-password" className="form-label">
                  Mot de passe
                </label>
                <button type="button" data-henri-target="login-forgot" onClick={() => switchMode("reset")} className="form-link tw:text-xs tw:bg-transparent tw:border-0 tw:p-0 tw:cursor-pointer">
                  Mot de passe oublié ?
                </button>
              </div>
              <PasswordInput
                id="login-password"
                autoComplete="current-password"
                maxLength={128}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <label className="tw:flex tw:items-start tw:gap-2.5 tw:text-sm tw:text-[var(--color-museum-text)] tw:cursor-pointer">
              <input
                type="checkbox"
                className="form-checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
              />
              <span>
                Rester connecté sur cet appareil
                <span className="tw:block tw:text-xs tw:text-[var(--color-museum-muted)]">
                  Sinon, la session se ferme avec l&apos;onglet. À éviter sur un ordinateur partagé.
                </span>
              </span>
            </label>

            <button type="submit" className="btn btn-primary tw:w-full" disabled={submitting || (!configured && !import.meta.env.DEV)}>
              {submitting ? "Connexion…" : "Se connecter"}
            </button>
          </form>

          <div className="auth-divider">ou</div>
          <GoogleButton onClick={() => void handleGoogle()} disabled={submitting || !configured} />
        </AuthCard>
      ) : (
        <AuthCard
          title="Mot de passe oublié"
          subtitle="Recevez un lien sécurisé pour choisir un nouveau mot de passe."
          footer={
            <button type="button" onClick={() => switchMode("login")} className="form-link tw:bg-transparent tw:border-0 tw:p-0 tw:cursor-pointer">
              ← Retour à la connexion
            </button>
          }
        >
          <form noValidate onSubmit={(e) => void handleReset(e)} className="tw:flex tw:flex-col tw:gap-4" aria-busy={submitting}>
            {error && <FormAlert tone="error">{error}</FormAlert>}
            {resetSent && (
              <FormAlert tone="success">
                Si un compte est associé à cette adresse, un e-mail de réinitialisation vient d&apos;être
                envoyé. Pensez à vérifier vos indésirables.
              </FormAlert>
            )}

            {emailField}

            <button type="submit" className="btn btn-primary tw:w-full" disabled={submitting || !configured}>
              {submitting ? "Envoi…" : "Envoyer le lien"}
            </button>
          </form>
        </AuthCard>
      )}
    </>
  );
}
