// Actions d'authentification (connexion, inscription, Google, mot de passe oublié, déconnexion).

import {
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { requireAuth } from "../lib/firebase";
import { ensureProfile, PROFILE_UPDATED_EVENT, validatePseudo } from "../store/profileRepo";
import { normalizeEmail, validateEmail, validatePassword } from "./validation";

/**
 * « Se souvenir de moi » : session conservée (IndexedDB) entre les visites,
 * sinon le jeton est effacé à la fermeture de l'onglet.
 */
async function applyPersistence(remember: boolean): Promise<void> {
  await setPersistence(requireAuth(), remember ? indexedDBLocalPersistence : browserSessionPersistence);
}

/** URL vers laquelle renvoient les e-mails Firebase (vérification, réinitialisation). */
function actionCodeSettings() {
  return { url: `${window.location.origin}/login`, handleCodeInApp: false };
}

export async function signInWithEmail(email: string, password: string, remember: boolean): Promise<User> {
  const auth = requireAuth();
  const emailError = validateEmail(email);
  if (emailError || !password) {
    throw new FirebaseError("auth/invalid-credential", "Identifiants invalides");
  }
  await applyPersistence(remember);
  const { user } = await signInWithEmailAndPassword(auth, normalizeEmail(email), password);
  await ensureProfile(user);
  window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
  return user;
}

export async function signUpWithEmail(pseudo: string, email: string, password: string): Promise<User> {
  const auth = requireAuth();
  const pseudoError = validatePseudo(pseudo) ?? validateEmail(email) ?? validatePassword(password);
  if (pseudoError) throw new Error(pseudoError);

  // Après inscription, on garde la session uniquement pour l'onglet courant.
  await applyPersistence(false);
  const { user } = await createUserWithEmailAndPassword(auth, normalizeEmail(email), password);
  await updateProfile(user, { displayName: pseudo.trim() });
  await ensureProfile(user, pseudo.trim());
  window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));

  try {
    await sendEmailVerification(user, actionCodeSettings());
  } catch {
    // Non bloquant : l'utilisateur pourra redemander l'e-mail de vérification.
  }
  return user;
}

export async function signInWithGoogle(remember: boolean): Promise<User> {
  const auth = requireAuth();
  await applyPersistence(remember);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const { user } = await signInWithPopup(auth, provider);
  await ensureProfile(user);
  window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
  return user;
}

/**
 * Envoie l'e-mail de réinitialisation. Ne révèle jamais si le compte existe :
 * seules les erreurs techniques (réseau, quota) sont remontées.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const auth = requireAuth();
  const emailError = validateEmail(email);
  if (emailError) throw new Error(emailError);
  try {
    await sendPasswordResetEmail(auth, normalizeEmail(email), actionCodeSettings());
  } catch (error) {
    if (
      error instanceof FirebaseError &&
      (error.code === "auth/too-many-requests" || error.code === "auth/network-request-failed")
    ) {
      throw error;
    }
  }
}

export async function resendVerificationEmail(): Promise<void> {
  const user = requireAuth().currentUser;
  if (user && !user.emailVerified) await sendEmailVerification(user, actionCodeSettings());
}

export async function signOutUser(): Promise<void> {
  await signOut(requireAuth());
}
