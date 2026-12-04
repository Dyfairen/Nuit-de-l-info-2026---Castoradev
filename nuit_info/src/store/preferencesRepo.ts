// Préférences du joueur, persistées dans Firestore (`preferences/{uid}`) avec un cache localStorage :
// - `herryLevel` : fréquence d'intrusion de Herry le protogène (de « muet » à « clippy ») ;
// - `hiddenCards` : cartes dont le joueur s'est débarrassé. Elles disparaissent de l'album
//   jusqu'à ce qu'il les obtienne à nouveau (gacha ou casino).

import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import { getCurrentProfile } from "./profileRepo";

export const PREFERENCES_COLLECTION = "preferences";
export const PREFERENCES_UPDATED_EVENT = "castordevs:preferences-updated";

export const HERRY_LEVELS = ["muet", "rare", "normal", "bavard", "clippy"] as const;
export type HerryLevel = (typeof HERRY_LEVELS)[number];

export interface PlayerPreferences {
  herryLevel: HerryLevel;
  /** Ids des cartes jetées (masquées de l'album tant qu'elles ne sont pas ré-obtenues). */
  hiddenCards: string[];
}

export interface FirestorePreferencesDoc extends PlayerPreferences {
  userId: string;
  updatedAt: number;
}

export const DEFAULT_PREFERENCES: PlayerPreferences = { herryLevel: "normal", hiddenCards: [] };

export const PREFERENCES_LOCAL_KEY_PREFIX = "castordevs:v1:preferences:";
const GUEST_ID = "invite";

function isHerryLevel(value: unknown): value is HerryLevel {
  return typeof value === "string" && (HERRY_LEVELS as readonly string[]).includes(value);
}

function parsePreferences(value: unknown): PlayerPreferences | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (!isHerryLevel(raw.herryLevel)) return null;
  const hiddenCards = Array.isArray(raw.hiddenCards)
    ? raw.hiddenCards.filter((id): id is string => typeof id === "string")
    : [];
  return { herryLevel: raw.herryLevel, hiddenCards: [...new Set(hiddenCards)] };
}

function readLocal(userId: string): PlayerPreferences | null {
  try {
    const raw = localStorage.getItem(PREFERENCES_LOCAL_KEY_PREFIX + userId);
    return raw ? parsePreferences(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function writeLocal(userId: string, prefs: PlayerPreferences): void {
  try {
    localStorage.setItem(PREFERENCES_LOCAL_KEY_PREFIX + userId, JSON.stringify(prefs));
  } catch {
    // Quota plein ou stockage indisponible : non bloquant.
  }
}

/** Identifiant du joueur connecté (Firebase ou compte de dev), ou « invite ». */
async function currentUserId(): Promise<string> {
  const profile = await getCurrentProfile();
  return profile?.id ?? GUEST_ID;
}

function canUseFirestore(userId: string): boolean {
  return Boolean(db && auth?.currentUser && auth.currentUser.uid === userId);
}

/** Dernières préférences connues (évite de relire Firestore à chaque appel). */
let memo: { userId: string; prefs: PlayerPreferences } | null = null;

export async function loadPreferences(): Promise<PlayerPreferences> {
  const userId = await currentUserId();
  if (memo && memo.userId === userId) return memo.prefs;

  let prefs = readLocal(userId) ?? DEFAULT_PREFERENCES;

  if (db && canUseFirestore(userId)) {
    try {
      const snap = await getDoc(doc(db, PREFERENCES_COLLECTION, userId));
      const remote = snap.exists() ? parsePreferences(snap.data()) : null;
      if (remote) {
        prefs = remote;
        writeLocal(userId, prefs);
      }
    } catch (err) {
      if (import.meta.env.DEV) console.warn("[preferencesRepo] Lecture Firestore impossible, cache local utilisé :", err);
    }
  }

  memo = { userId, prefs };
  return prefs;
}

async function savePreferences(update: (current: PlayerPreferences) => PlayerPreferences): Promise<PlayerPreferences> {
  const userId = await currentUserId();
  const current = await loadPreferences();
  const next = update(current);
  memo = { userId, prefs: next };
  writeLocal(userId, next);
  window.dispatchEvent(new CustomEvent<PlayerPreferences>(PREFERENCES_UPDATED_EVENT, { detail: next }));

  if (db && canUseFirestore(userId)) {
    const payload: FirestorePreferencesDoc = { userId, ...next, updatedAt: Date.now() };
    try {
      await setDoc(doc(db, PREFERENCES_COLLECTION, userId), payload);
    } catch (err) {
      if (import.meta.env.DEV) console.warn("[preferencesRepo] Écriture Firestore impossible, conservé en local :", err);
    }
  }
  return next;
}

export function setHerryLevel(herryLevel: HerryLevel): Promise<PlayerPreferences> {
  return savePreferences((p) => ({ ...p, herryLevel }));
}

/** Masque une carte jetée de l'album. */
export function hideCard(cardId: string): Promise<PlayerPreferences> {
  return savePreferences((p) => (p.hiddenCards.includes(cardId) ? p : { ...p, hiddenCards: [...p.hiddenCards, cardId] }));
}

/** Rend de nouveau visibles des cartes qui viennent d'être obtenues (re-pull, casino). */
export async function unhideCards(cardIds: readonly string[]): Promise<void> {
  if (cardIds.length === 0) return;
  const current = await loadPreferences();
  const ids = new Set(cardIds);
  if (!current.hiddenCards.some((id) => ids.has(id))) return;
  await savePreferences((p) => ({ ...p, hiddenCards: p.hiddenCards.filter((id) => !ids.has(id)) }));
}
