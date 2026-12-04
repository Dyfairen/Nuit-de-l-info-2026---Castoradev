// Persistance des profils : seul module qui touche au stockage.
// L'identité est gérée par Firebase Auth (UID) et les données sont persistées dans Cloud Firestore
// sur deux collections distinctes :
// - `users/{uid}` : données utilisateur (id, pseudo, role, points, lastGachaPullAt, createdAt, updatedAt)
// - `collections/{uid}` : collection de cartes possédées (userId, cards, totalCards, uniqueCards, updatedAt)
// avec un cache localStorage en repli hors-ligne.

import { signOut, type User } from "firebase/auth";
import { doc, getDoc, writeBatch, type Firestore } from "firebase/firestore";
import {
  buildDevProfile,
  clearDevSessionAccount,
  findDevAccountByEmail,
  getDevSessionAccount,
} from "../auth/devAccounts";
import { auth, db, FIRESTORE_COLLECTIONS } from "../lib/firebase";
import { getCard } from "../data/cards";
import { createProfile, type Profile, type UserRole } from "./profile";

const PROFILES_KEY = "castordevs:v1:profiles";
const LEGACY_PROFILES_COLLECTION = "profiles";

/** Événement émis quand le profil ou la session change (écouté par le Header et les pages). */
export const PROFILE_UPDATED_EVENT = "castordevs:profile-updated";

export interface FirestoreUserDoc {
  id: string;
  pseudo: string;
  role: UserRole;
  points: number;
  lastGachaPullAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface FirestoreUserCollectionDoc {
  userId: string;
  cards: Record<string, number>;
  totalCards: number;
  uniqueCards: number;
  updatedAt: number;
}

type ProfileMap = Record<string, Profile>;

function isUserRole(value: unknown): value is UserRole {
  return value === "admin" || value === "user";
}

function isCollectionMap(value: unknown): value is Record<string, number> {
  return (
    typeof value === "object" &&
    value !== null &&
    Object.values(value).every((n) => typeof n === "number" && Number.isInteger(n) && n >= 0)
  );
}

function isProfile(value: unknown): value is Profile {
  if (typeof value !== "object" || value === null) return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.id === "string" &&
    typeof p.pseudo === "string" &&
    (p.role === undefined || isUserRole(p.role)) &&
    typeof p.points === "number" &&
    (p.lastGachaPullAt === null || typeof p.lastGachaPullAt === "number") &&
    isCollectionMap(p.collection) &&
    typeof p.createdAt === "number"
  );
}

function isUserDoc(value: unknown): value is FirestoreUserDoc {
  if (typeof value !== "object" || value === null) return false;
  const u = value as Record<string, unknown>;
  return (
    typeof u.id === "string" &&
    typeof u.pseudo === "string" &&
    isUserRole(u.role) &&
    typeof u.points === "number" &&
    Number.isInteger(u.points) &&
    u.points >= 0 &&
    (u.lastGachaPullAt === null || typeof u.lastGachaPullAt === "number") &&
    typeof u.createdAt === "number" &&
    typeof u.updatedAt === "number"
  );
}

function isUserCollectionDoc(value: unknown): value is FirestoreUserCollectionDoc {
  if (typeof value !== "object" || value === null) return false;
  const c = value as Record<string, unknown>;
  return (
    typeof c.userId === "string" &&
    isCollectionMap(c.cards) &&
    typeof c.totalCards === "number" &&
    typeof c.uniqueCards === "number" &&
    typeof c.updatedAt === "number"
  );
}

export function normalizeCollectionMap(collection: Record<string, number>): Record<string, number> {
  const normalized: Record<string, number> = {};
  for (const [cardId, count] of Object.entries(collection)) {
    if (typeof count === "number" && Number.isInteger(count) && count > 0 && getCard(cardId)) {
      normalized[cardId] = count;
    }
  }
  return normalized;
}

export function toFirestoreUserDoc(profile: Profile, now = Date.now()): FirestoreUserDoc {
  return {
    id: profile.id,
    pseudo: profile.pseudo,
    role: profile.role ?? "user",
    points: profile.points,
    lastGachaPullAt: profile.lastGachaPullAt,
    createdAt: profile.createdAt,
    updatedAt: now,
  };
}

export function toFirestoreUserCollectionDoc(profile: Profile, now = Date.now()): FirestoreUserCollectionDoc {
  const cards = normalizeCollectionMap(profile.collection);
  const counts = Object.values(cards);
  const totalCards = counts.reduce((sum, n) => sum + n, 0);
  return {
    userId: profile.id,
    cards,
    totalCards,
    uniqueCards: counts.length,
    updatedAt: now,
  };
}

async function writeProfileToFirestore(firestore: Firestore, profile: Profile, now = Date.now()): Promise<void> {
  const batch = writeBatch(firestore);
  batch.set(doc(firestore, FIRESTORE_COLLECTIONS.users, profile.id), toFirestoreUserDoc(profile, now));
  batch.set(doc(firestore, FIRESTORE_COLLECTIONS.collections, profile.id), toFirestoreUserCollectionDoc(profile, now));
  await batch.commit();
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
      if (isProfile(value)) {
        result[id] = { ...value, role: value.role ?? "user" };
      }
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
  const devPreset = findDevAccountByEmail(user.email);

  if (db) {
    try {
      const userRef = doc(db, FIRESTORE_COLLECTIONS.users, user.uid);
      const collectionRef = doc(db, FIRESTORE_COLLECTIONS.collections, user.uid);
      const [userSnap, collectionSnap] = await Promise.all([getDoc(userRef), getDoc(collectionRef)]);

      if (userSnap.exists() && isUserDoc(userSnap.data())) {
        const userDoc = userSnap.data() as FirestoreUserDoc;
        const hasCollectionDoc = collectionSnap.exists() && isUserCollectionDoc(collectionSnap.data());
        const cards = hasCollectionDoc
          ? normalizeCollectionMap((collectionSnap.data() as FirestoreUserCollectionDoc).cards)
          : normalizeCollectionMap(localExisting?.collection ?? {});

        let profile: Profile = {
          id: userDoc.id,
          pseudo: userDoc.pseudo,
          role: userDoc.role,
          points: userDoc.points,
          lastGachaPullAt: userDoc.lastGachaPullAt,
          collection: cards,
          createdAt: userDoc.createdAt,
        };

        const needsPseudoUpdate = Boolean(desiredPseudo && profile.pseudo !== desiredPseudo && !validatePseudo(desiredPseudo));
        if (needsPseudoUpdate && desiredPseudo) {
          profile = { ...profile, pseudo: desiredPseudo };
        }

        if (needsPseudoUpdate || !hasCollectionDoc) {
          await writeProfileToFirestore(db, profile);
        }

        cacheLocalProfile(profile);
        return profile;
      }

      // Migration douce depuis l'ancien document `profiles/{uid}`, le cache local, ou création d'un nouveau profil.
      const legacyRef = doc(db, LEGACY_PROFILES_COLLECTION, user.uid);
      const legacySnap = await getDoc(legacyRef);
      const legacyData = legacySnap.exists() && isProfile(legacySnap.data()) ? (legacySnap.data() as Profile) : undefined;

      const base =
        legacyData ??
        localExisting ??
        (devPreset
          ? { ...buildDevProfile(devPreset), id: user.uid }
          : createProfile(desiredPseudo || defaultPseudo(user), Date.now(), user.uid));

      // Côté client, un utilisateur non-admin ne peut s'auto-attribuer que le rôle `user` selon firestore.rules.
      let isTokenAdmin = false;
      try {
        const token = await user.getIdTokenResult();
        isTokenAdmin = token.claims.role === "admin";
      } catch {
        isTokenAdmin = false;
      }

      const targetRole: UserRole = isTokenAdmin && devPreset?.role === "admin" ? "admin" : (base.role ?? "user") === "admin" && isTokenAdmin ? "admin" : "user";

      const created: Profile = {
        ...base,
        role: targetRole,
        pseudo:
          desiredPseudo && base.pseudo !== desiredPseudo && !validatePseudo(desiredPseudo)
            ? desiredPseudo
            : base.pseudo,
        collection: normalizeCollectionMap(base.collection),
      };

      const now = Date.now();
      const batch = writeBatch(db);
      batch.set(userRef, toFirestoreUserDoc(created, now));
      batch.set(collectionRef, toFirestoreUserCollectionDoc(created, now));
      if (legacyData) {
        batch.delete(legacyRef);
      }
      await batch.commit();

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
  const created = devPreset
    ? { ...buildDevProfile(devPreset), id: user.uid }
    : createProfile(desiredPseudo || defaultPseudo(user), Date.now(), user.uid);
  cacheLocalProfile(created);
  return created;
}

function getDevFallbackProfile(): Profile | null {
  if (!import.meta.env.DEV) return null;
  const devAccount = getDevSessionAccount();
  if (!devAccount) return null;
  const localProfiles = readLocalProfiles();
  const existing = localProfiles[devAccount.uid];
  if (existing) return existing;
  const created = buildDevProfile(devAccount);
  cacheLocalProfile(created);
  return created;
}

/** Profil de la session en cours, ou null si personne n'est connecté. */
export async function getCurrentProfile(): Promise<Profile | null> {
  if (!auth) {
    return getDevFallbackProfile();
  }
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    return getDevFallbackProfile();
  }
  return ensureProfile(user);
}

export async function logout(): Promise<void> {
  clearDevSessionAccount();
  if (auth) await signOut(auth);
}

export async function saveProfile(profile: Profile): Promise<Profile> {
  const normalizedProfile: Profile = {
    ...profile,
    role: profile.role ?? "user",
    collection: normalizeCollectionMap(profile.collection),
  };
  cacheLocalProfile(normalizedProfile);

  if (db && auth?.currentUser?.uid === normalizedProfile.id) {
    try {
      await writeProfileToFirestore(db, normalizedProfile);
    } catch (err) {
      if (import.meta.env.DEV) {
        console.warn("[profileRepo] Échec d'enregistrement Firestore, conservé en cache local :", err);
      }
    }
  }

  return normalizedProfile;
}

/** Supprime le profil et ses données (droit à l'effacement, « Conforme by design »). */
export async function deleteProfile(id: string): Promise<void> {
  removeLocalProfile(id);

  const devSession = getDevSessionAccount();
  if (devSession?.uid === id) {
    clearDevSessionAccount();
  }

  if (db && auth?.currentUser?.uid === id) {
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, FIRESTORE_COLLECTIONS.users, id));
      batch.delete(doc(db, FIRESTORE_COLLECTIONS.collections, id));
      batch.delete(doc(db, LEGACY_PROFILES_COLLECTION, id));
      await batch.commit();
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
