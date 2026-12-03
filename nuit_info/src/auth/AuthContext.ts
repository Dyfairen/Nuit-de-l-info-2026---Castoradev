import { createContext, useContext } from "react";
import type { User } from "firebase/auth";

export interface AuthState {
  /** Utilisateur Firebase connecté, ou null. */
  user: User | null;
  /** true tant que Firebase n'a pas restauré la session (évite un « flash » de déconnexion). */
  loading: boolean;
  /** false si les variables VITE_FIREBASE_* sont absentes. */
  configured: boolean;
}

export const AuthContext = createContext<AuthState>({ user: null, loading: true, configured: false });

export function useAuth(): AuthState {
  return useContext(AuthContext);
}
