// Persistance des profils : seul module qui touche au stockage.
// L'identité est gérée par Firebase Auth (UID) et les profils sont persistés dans Cloud Firestore
// (collection `profiles/{uid}`), avec un cache localStorage en repli hors-ligne.

import { signOut, type User } from "firebase/auth";
import { deleteDoc, doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import { createProfile, type Profile } from "./profile";

const PROFILES_KEY = "castordevs:v1:profiles";
const FIRESTORE_COLLECTION = "profiles";

/** Événement émis quand le profil ou la session change (écouté par le Header et les pages). */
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
    Object.values(p.collection).every((n) => typeof n === "number" && Number.isInteger(n) && n >= 0) &&
    typeof p.createdAt === "number"
  );
}

/** Lit le cache local des profils ; une donnée corrompue est ignorée au lieu de faire planter l'app. */
function readLocalProfiles(): ProfileMap {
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

function writeLocalProfiles(profiles: ProfileMap): void {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
  } catch {
    // Quota localStorage plein ou indisponible : non bloquant si Firestore est actif.
  }
}

function cacheLocalProfile(profile: Profile): void {
  const profiles = readLocalProfiles();
  profiles[profile.id] = profile;
  writeLocalProfiles(profiles);
}

function removeLocalProfile(id: string): void {
  const profiles = readLocalProfiles();
  delete profiles[id];
  writeLocalProfiles(profiles);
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
  const localProfiles = readLocalProfiles();
  const localExisting = localProfiles[user.uid];
  const desiredPseudo = pseudo?.trim();

  if (db) {
    try {
      const ref = doc(db, FIRESTORE_COLLECTION, user.uid);
      const snapshot = await getDoc(ref);
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (isProfile(data)) {
          if (desiredPseudo && data.pseudo !== desiredPseudo && !validatePseudo(desiredPseudo)) {
            const updated: Profile = { ...data, pseudo: desiredPseudo };
            await setDoc(ref, updated);
            cacheLocalProfile(updated);
            return updated;
          }
          cacheLocalProfile(data);
          return data;
        }
      }

      // Migration douce depuis le cache local ou création d'un nouveau profil dans Firestore.
      const base =
        localExisting ?? createProfile(desiredPseudo || defaultPseudo(user), Date.now(), user.uid);
      const created: Profile =
        desiredPseudo && base.pseudo !== desiredPseudo && !validatePseudo(desiredPseudo)
          ? { ...base, pseudo: desiredPseudo }
          : base;
      await setDoc(ref, created);
      cacheLocalProfile(created);
      return created;
    } catch (err) {
      if (import.meta.env.DEV) {
        console.warn("[profileRepo] Firestore indisponible, repli sur le cache local :", err);
      }
    }
  }

  if (localExisting) {
    if (desiredPseudo && localExisting.pseudo !== desiredPseudo && !validatePseudo(desiredPseudo)) {
      const updated: Profile = { ...localExisting, pseudo: desiredPseudo };
      cacheLocalProfile(updated);
      return updated;
    }
    return localExisting;
  }
  const created = createProfile(desiredPseudo || defaultPseudo(user), Date.now(), user.uid);
  cacheLocalProfile(created);
  return created;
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
  cacheLocalProfile(profile);

  if (db && auth?.currentUser?.uid === profile.id) {
    try {
      await setDoc(doc(db, FIRESTORE_COLLECTION, profile.id), profile);
    } catch (err) {
      if (import.meta.env.DEV) {
        console.warn("[profileRepo] Échec d'enregistrement Firestore, conservé en cache local :", err);
      }
    }
  }

  return profile;
}

/** Supprime le profil et ses données (droit à l'effacement, « Conforme by design »). */
export async function deleteProfile(id: string): Promise<void> {
  removeLocalProfile(id);

  if (db && auth?.currentUser?.uid === id) {
    try {
      await deleteDoc(doc(db, FIRESTORE_COLLECTION, id));
    } catch (err) {
      if (import.meta.env.DEV) {
        console.warn("[profileRepo] Échec de suppression Firestore :", err);
      }
    }
  }

  if (auth?.currentUser?.uid === id) {
    await signOut(auth);
  }
}
