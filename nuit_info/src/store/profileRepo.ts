// Persistance des profils : seul module qui touche au stockage.
// L'identité est gérée par Firebase Auth (UID) ; les données de jeu restent pour l'instant
// dans le localStorage, indexées par UID. L'API est asynchrone pour pouvoir la remplacer
// par des appels authentifiés (src/auth/tokens.ts → authFetch) sans toucher aux pages.

import { signOut, type User } from "firebase/auth";
import { auth } from "../lib/firebase";
import { createProfile, type Profile } from "./profile";

const PROFILES_KEY = "castordevs:v1:profiles";

/** Événement émis quand le profil ou la session change (écouté par le Header). */
export const PROFILE_UPDATED_EVENT = "castordevs:profile-updated";

type ProfileMap = Record<string, Profile>;

function isProfile(value: unknown): value is Profile {
  if (typeof value !== "object" || value === null) return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.id === "string" &&
    typeof p.pseudo === "string" &&
    typeof p.points === "number" &&
    (p.lastGachaPullAt === null || typeof p.lastGachaPullAt === "number") &&
    typeof p.collection === "object" &&
    p.collection !== null &&
    Object.values(p.collection).every((n) => Number.isInteger(n) && (n as number) >= 0) &&
    typeof p.createdAt === "number"
  );
}

/** Lit tous les profils ; une donnée corrompue est ignorée au lieu de faire planter l'app. */
function readProfiles(): ProfileMap {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return {};
    const result: ProfileMap = {};
    for (const [id, value] of Object.entries(parsed)) {
      if (isProfile(value)) result[id] = value;
    }
    return result;
  } catch {
    return {};
  }
}

function writeProfiles(profiles: ProfileMap): void {
  localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
}

export function validatePseudo(pseudo: string): string | null {
  const p = pseudo.trim();
  if (p.length < 3) return "Le pseudo doit contenir au moins 3 caractères.";
  if (p.length > 20) return "Le pseudo doit contenir au plus 20 caractères.";
  if (!/^[\p{L}\p{N}_-]+$/u.test(p)) return "Le pseudo ne peut contenir que des lettres, chiffres, tirets et underscores.";
  return null;
}

/** Pseudo par défaut dérivé du compte Firebase (nom affiché ou début de l'e-mail). */
function defaultPseudo(user: User): string {
  const candidates = [user.displayName, user.email?.split("@")[0]];
  for (const raw of candidates) {
    const cleaned = (raw ?? "").replace(/[^\p{L}\p{N}_-]/gu, "").slice(0, 20);
    if (!validatePseudo(cleaned)) return cleaned;
  }
  return `Joueur-${user.uid.slice(0, 6)}`;
}

/** Récupère (ou crée au premier passage) le profil de jeu associé à un compte Firebase. */
export async function ensureProfile(user: User, pseudo?: string): Promise<Profile> {
  const profiles = readProfiles();
  let profile = profiles[user.uid];
  if (!profile) {
    profile = createProfile(pseudo ?? defaultPseudo(user), Date.now(), user.uid);
    profiles[user.uid] = profile;
    writeProfiles(profiles);
  }
  return profile;
}

/** Profil de la session en cours, ou null si personne n'est connecté. */
export async function getCurrentProfile(): Promise<Profile | null> {
  if (!auth) return null;
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) return null;
  return ensureProfile(user);
}

export async function logout(): Promise<void> {
  if (auth) await signOut(auth);
}

export async function saveProfile(profile: Profile): Promise<Profile> {
  const profiles = readProfiles();
  profiles[profile.id] = profile;
  writeProfiles(profiles);
  return profile;
}

/** Supprime le profil et ses données (droit à l'effacement, « Conforme by design »). */
export async function deleteProfile(id: string): Promise<void> {
  const profiles = readProfiles();
  delete profiles[id];
  writeProfiles(profiles);
  if (auth?.currentUser?.uid === id) await signOut(auth);
}
