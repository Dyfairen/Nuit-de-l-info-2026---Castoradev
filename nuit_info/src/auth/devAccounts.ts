// Comptes de développement / émulateur par défaut (désactivés en production).
// Firebase Auth exigeant un e-mail et >= 6 caractères, les identifiants courts
// `admin`/`admin` et `test`/`test` sont mappés ici uniquement en mode DEV.

import { STARTER_DECK_COLLECTION } from "../data/cards";
import { GACHA_MAX_PULLS, STARTING_COINS, type Profile, type UserRole } from "../store/profile";

export interface DevAccount {
  key: "admin" | "test";
  uid: string;
  username: string;
  password: string;
  email: string;
  firebasePassword: string;
  pseudo: string;
  role: UserRole;
  initialCoins: number;
  initialCollection: Record<string, number>;
}

const DEV_SESSION_KEY = "castordevs:v1:dev-session";

export const DEV_ACCOUNTS: readonly DevAccount[] = import.meta.env.DEV
  ? [
      {
        key: "admin",
        uid: "dev-admin",
        username: "admin",
        password: "admin",
        email: "admin@castordevs.local",
        firebasePassword: "admin-castor-2026",
        pseudo: "Admin",
        role: "admin",
        initialCoins: 9999,
        initialCollection: { ...STARTER_DECK_COLLECTION },
      },
      {
        key: "test",
        uid: "dev-test",
        username: "test",
        password: "test",
        email: "test@castordevs.local",
        firebasePassword: "test-castor-2026",
        pseudo: "Testeur",
        role: "user",
        initialCoins: STARTING_COINS,
        initialCollection: { ...STARTER_DECK_COLLECTION },
      },
    ]
  : [];

export function findDevAccountByCredentials(identifier: string, password: string): DevAccount | null {
  if (!import.meta.env.DEV) return null;
  const normalized = identifier.trim().toLowerCase();
  return (
    DEV_ACCOUNTS.find(
      (acc) => (acc.username === normalized || acc.email === normalized) && acc.password === password,
    ) ?? null
  );
}

export function findDevAccountByEmail(email: string | null | undefined): DevAccount | null {
  if (!import.meta.env.DEV || !email) return null;
  const normalized = email.trim().toLowerCase();
  return DEV_ACCOUNTS.find((acc) => acc.email === normalized) ?? null;
}

export function findDevAccountByUid(uid: string): DevAccount | null {
  if (!import.meta.env.DEV) return null;
  return DEV_ACCOUNTS.find((acc) => acc.uid === uid) ?? null;
}

export function buildDevProfile(account: DevAccount, now = Date.now()): Profile {
  return {
    id: account.uid,
    pseudo: account.pseudo,
    role: account.role,
    coins: account.initialCoins,
    gachaPulls: GACHA_MAX_PULLS,
    gachaRechargeAt: null,
    collection: { ...account.initialCollection },
    createdAt: now,
  };
}

export function getDevSessionAccount(): DevAccount | null {
  if (!import.meta.env.DEV) return null;
  try {
    const uid = localStorage.getItem(DEV_SESSION_KEY);
    return uid ? findDevAccountByUid(uid) : null;
  } catch {
    return null;
  }
}

export function setDevSessionAccount(account: DevAccount): void {
  if (!import.meta.env.DEV) return;
  try {
    localStorage.setItem(DEV_SESSION_KEY, account.uid);
  } catch {
    // Non bloquant si localStorage est indisponible.
  }
}

export function clearDevSessionAccount(): void {
  if (!import.meta.env.DEV) return;
  try {
    localStorage.removeItem(DEV_SESSION_KEY);
  } catch {
    // Ignoré.
  }
}
