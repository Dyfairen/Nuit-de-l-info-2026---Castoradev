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
import { auth, requireAuth } from "../lib/firebase";
import { ensureProfile, PROFILE_UPDATED_EVENT, validatePseudo } from "../store/profileRepo";
import { clearDevSessionAccount, findDevAccountByCredentials, setDevSessionAccount } from "./devAccounts";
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
  return { url: `${window.location.origin}${import.meta.env.BASE_URL}login`, handleCodeInApp: false };
}

export async function signInWithEmail(email: string, password: string, remember: boolean): Promise<User | null> {
  const devAccount = findDevAccountByCredentials(email, password);
  if (devAccount) {
    if (!auth) {
      setDevSessionAccount(devAccount);
      window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
      return null;
    }

    await applyPersistence(remember);
    let signedInUser: User;
    try {
      const result = await signInWithEmailAndPassword(auth, devAccount.email, devAccount.firebasePassword);
      signedInUser = result.user;
    } catch (err) {
      const isEmulatorMode = Boolean(import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_URL);
      if (isEmulatorMode && err instanceof FirebaseError && err.code === "auth/network-request-failed") {
        // Émulateur non démarré : repli sur la session dev locale pour ne pas bloquer l'exécution.
        setDevSessionAccount(devAccount);
        window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
        return null;
      }

      const canAutoCreateInEmulator =
        isEmulatorMode &&
        err instanceof FirebaseError &&
        (err.code === "auth/user-not-found" || err.code === "auth/invalid-credential");
      if (!canAutoCreateInEmulator) throw err;

      const created = await createUserWithEmailAndPassword(auth, devAccount.email, devAccount.firebasePassword);
      await updateProfile(created.user, { displayName: devAccount.pseudo });
      signedInUser = created.user;
    }

    await ensureProfile(signedInUser, devAccount.pseudo);
    window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
    return signedInUser;
  }

  const firebaseAuth = requireAuth();
  const emailError = validateEmail(email);
  if (emailError || !password) {
    throw new FirebaseError("auth/invalid-credential", "Identifiants invalides");
  }
  await applyPersistence(remember);
  const { user } = await signInWithEmailAndPassword(firebaseAuth, normalizeEmail(email), password);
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
  clearDevSessionAccount();
  if (auth) await signOut(auth);
  window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
}
