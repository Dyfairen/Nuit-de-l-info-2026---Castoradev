// Persistance des profils : seul module qui touche au stockage.
// Implémentation actuelle : localStorage du navigateur. L'API est asynchrone pour
// pouvoir la remplacer par des appels à une API REST (backend Docker) sans toucher aux pages.

import { createProfile, profileIdFromPseudo, type Profile } from "./profile";

const PROFILES_KEY = "castordevs:v1:profiles";
const SESSION_KEY = "castordevs:v1:session";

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

/** Profil de la session en cours, ou null si personne n'est connecté. */
export async function getCurrentProfile(): Promise<Profile | null> {
  const id = localStorage.getItem(SESSION_KEY);
  if (!id) return null;
  return readProfiles()[id] ?? null;
}

/** Connecte le joueur ; crée son profil s'il n'existe pas encore. */
export async function login(pseudo: string): Promise<Profile> {
  const error = validatePseudo(pseudo);
  if (error) throw new Error(error);
  const profiles = readProfiles();
  const id = profileIdFromPseudo(pseudo);
  let profile = profiles[id];
  if (!profile) {
    profile = createProfile(pseudo);
    profiles[id] = profile;
    writeProfiles(profiles);
  }
  localStorage.setItem(SESSION_KEY, id);
  return profile;
}

export async function logout(): Promise<void> {
  localStorage.removeItem(SESSION_KEY);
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
  if (localStorage.getItem(SESSION_KEY) === id) localStorage.removeItem(SESSION_KEY);
}
