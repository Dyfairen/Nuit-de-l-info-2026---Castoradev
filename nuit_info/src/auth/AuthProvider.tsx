import { useEffect, useState, type ReactNode } from "react";
import { onIdTokenChanged, signOut, type User } from "firebase/auth";
import { auth, isFirebaseConfigured } from "../lib/firebase";
import { PROFILE_UPDATED_EVENT } from "../store/profileRepo";
import { AuthContext } from "./AuthContext";
import { getDevSessionAccount, type DevAccount } from "./devAccounts";
import { MAX_SESSION_AGE_MS } from "./tokens";

function toDevUser(account: DevAccount): User {
  return {
    uid: account.uid,
    email: account.email,
    displayName: account.pseudo,
    emailVerified: true,
    isAnonymous: false,
  } as unknown as User;
}

function getFallbackDevUser(): User | null {
  if (!import.meta.env.DEV) return null;
  const devAccount = getDevSessionAccount();
  return devAccount ? toDevUser(devAccount) : null;
}

/**
 * Suit l'état de connexion ET chaque renouvellement de jeton (onIdTokenChanged).
 * - Déconnecte si la session dépasse MAX_SESSION_AGE_MS depuis la dernière saisie du mot de passe.
 * - Si le refresh token est révoqué côté serveur, le SDK déconnecte et on reçoit user = null.
 * - Les autres onglets sont synchronisés automatiquement par Firebase.
 * - En mode DEV, suit également la session locale de développement (`admin`/`test`) si l'émulateur n'est pas actif.
 */
export default function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ user: User | null; loading: boolean }>(() => {
    if (!auth) {
      return { user: getFallbackDevUser(), loading: false };
    }
    return { user: null, loading: isFirebaseConfigured };
  });

  useEffect(() => {
    if (!auth) {
      if (!import.meta.env.DEV) return;
      const syncDevSession = () => {
        setState({ user: getFallbackDevUser(), loading: false });
      };
      window.addEventListener("storage", syncDevSession);
      window.addEventListener(PROFILE_UPDATED_EVENT, syncDevSession);
      return () => {
        window.removeEventListener("storage", syncDevSession);
        window.removeEventListener(PROFILE_UPDATED_EVENT, syncDevSession);
      };
    }

    const firebaseAuth = auth;

    const unsubscribeAuth = onIdTokenChanged(firebaseAuth, async (user) => {
      if (user) {
        try {
          const { authTime } = await user.getIdTokenResult();
          const authenticatedAt = Date.parse(authTime);
          if (Number.isFinite(authenticatedAt) && Date.now() - authenticatedAt > MAX_SESSION_AGE_MS) {
            await signOut(firebaseAuth); // rappellera ce listener avec user = null
            return;
          }
        } catch {
          // Jeton illisible / révoqué : le SDK gère la déconnexion.
        }
        setState({ user, loading: false });
      } else {
        setState({ user: getFallbackDevUser(), loading: false });
      }
      window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
    });

    if (!import.meta.env.DEV) {
      return unsubscribeAuth;
    }

    const syncDevWhenSignedOut = () => {
      if (!firebaseAuth.currentUser) {
        setState({ user: getFallbackDevUser(), loading: false });
      }
    };
    window.addEventListener("storage", syncDevWhenSignedOut);
    window.addEventListener(PROFILE_UPDATED_EVENT, syncDevWhenSignedOut);

    return () => {
      unsubscribeAuth();
      window.removeEventListener("storage", syncDevWhenSignedOut);
      window.removeEventListener(PROFILE_UPDATED_EVENT, syncDevWhenSignedOut);
    };
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, configured: isFirebaseConfigured }}>{children}</AuthContext.Provider>
  );
}
