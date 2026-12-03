import { useEffect, useState, type ReactNode } from "react";
import { onIdTokenChanged, signOut, type User } from "firebase/auth";
import { auth, isFirebaseConfigured } from "../lib/firebase";
import { PROFILE_UPDATED_EVENT } from "../store/profileRepo";
import { AuthContext } from "./AuthContext";
import { MAX_SESSION_AGE_MS } from "./tokens";

/**
 * Suit l'état de connexion ET chaque renouvellement de jeton (onIdTokenChanged).
 * - Déconnecte si la session dépasse MAX_SESSION_AGE_MS depuis la dernière saisie du mot de passe.
 * - Si le refresh token est révoqué côté serveur, le SDK déconnecte et on reçoit user = null.
 * - Les autres onglets sont synchronisés automatiquement par Firebase.
 */
export default function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ user: User | null; loading: boolean }>({
    user: null,
    loading: isFirebaseConfigured,
  });

  useEffect(() => {
    if (!auth) return;
    const firebaseAuth = auth;

    return onIdTokenChanged(firebaseAuth, async (user) => {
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
      }
      setState({ user, loading: false });
      window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
    });
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, configured: isFirebaseConfigured }}>{children}</AuthContext.Provider>
  );
}
