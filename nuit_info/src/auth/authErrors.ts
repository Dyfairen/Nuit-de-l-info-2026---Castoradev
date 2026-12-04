// Traduction des erreurs Firebase en messages clairs, sans divulguer si un compte existe
// (protection contre l'énumération des adresses e-mail).

import { FirebaseError } from "firebase/app";

export type AuthAction = "login" | "signup" | "reset" | "google" | "delete";

const GENERIC = "Une erreur est survenue. Veuillez réessayer.";

/** Renvoie le message à afficher, ou null si l'erreur doit être ignorée (popup fermée par l'utilisateur…). */
export function authErrorMessage(error: unknown, action: AuthAction): string | null {
  if (!(error instanceof FirebaseError)) {
    return error instanceof Error && error.message ? error.message : GENERIC;
  }

  switch (error.code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
    case "auth/user-cancelled":
      return null;

    case "auth/invalid-credential":
    case "auth/invalid-login-credentials":
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-email":
      if (action === "delete") {
        return "Mot de passe incorrect.";
      }
      return action === "signup"
        ? "Adresse e-mail invalide."
        : "Adresse e-mail ou mot de passe incorrect.";

    case "auth/requires-recent-login":
      return "Votre session est trop ancienne pour cette action sensible. Veuillez revalider votre connexion puis réessayer.";

    case "auth/email-already-in-use":
    case "auth/account-exists-with-different-credential":
      return "Impossible de créer un compte avec ces informations. Si vous avez déjà un compte, connectez-vous ou réinitialisez votre mot de passe.";

    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements":
      return "Le mot de passe ne respecte pas la politique de sécurité.";

    case "auth/too-many-requests":
      return "Trop de tentatives. Patientez quelques minutes avant de réessayer.";

    case "auth/network-request-failed":
      return "Connexion au serveur impossible. Vérifiez votre réseau.";

    case "auth/user-disabled":
      return "Ce compte a été désactivé.";

    case "auth/popup-blocked":
      return "La fenêtre de connexion a été bloquée par le navigateur. Autorisez les popups pour ce site.";

    case "auth/unauthorized-domain":
    case "auth/operation-not-allowed":
      return "Ce mode de connexion n'est pas activé pour ce site.";

    case "auth/firebase-app-check-token-is-invalid":
      return "Vérification anti-robot échouée. Rechargez la page.";

    default:
      return GENERIC;
  }
}
