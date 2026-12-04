// Persistance des profils : seul module qui touche au stockage.
// L'identité est gérée par Firebase Auth (UID) et les données sont persistées dans Cloud Firestore
// sur deux collections distinctes :
// - `users/{uid}` : données utilisateur (id, pseudo, role, coins, gachaPulls, gachaRechargeAt, createdAt, updatedAt)
// - `collections/{uid}` : collection de cartes possédées (userId, cards, totalCards, uniqueCards, duplicateCards, updatedAt)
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
import {
  createProfile,
  GACHA_MAX_PULLS,
  getGachaState,
  STARTING_COINS,
  type Profile,
  type UserRole,
} from "./profile";

const PROFILES_KEY = "castordevs:v1:profiles";
const LEGACY_PROFILES_COLLECTION = "profiles";

/** Événement émis quand le profil ou la session change (écouté par le Header et les pages). */
export const PROFILE_UPDATED_EVENT = "castordevs:profile-updated";

export interface FirestoreUserDoc {
  id: string;
  pseudo: string;
  role: UserRole;
  coins: number;
  gachaPulls: number;
  gachaRechargeAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface FirestoreUserCollectionDoc {
  userId: string;
  cards: Record<string, number>;
  totalCards: number;
  uniqueCards: number;
  duplicateCards: number;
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

function parseProfile(value: unknown): Profile | null {
  if (typeof value !== "object" || value === null) return null;
  const p = value as Record<string, unknown>;
  if (
    typeof p.id !== "string" ||
    typeof p.pseudo !== "string" ||
    (p.role !== undefined && !isUserRole(p.role)) ||
    !isCollectionMap(p.collection) ||
    typeof p.createdAt !== "number"
  ) {
    return null;
  }

  const rawCoins = typeof p.coins === "number" ? p.coins : typeof p.points === "number" ? p.points : null;
  if (rawCoins === null || !Number.isFinite(rawCoins) || rawCoins < 0) return null;

  const gachaPulls =
    typeof p.gachaPulls === "number" && Number.isInteger(p.gachaPulls)
      ? Math.max(0, Math.min(GACHA_MAX_PULLS, p.gachaPulls))
      : GACHA_MAX_PULLS;

  const gachaRechargeAt =
    gachaPulls >= GACHA_MAX_PULLS
      ? null
      : typeof p.gachaRechargeAt === "number"
        ? p.gachaRechargeAt
        : null;

  return {
    id: p.id,
    pseudo: p.pseudo,
    role: (p.role as UserRole | undefined) ?? "user",
    coins: Math.floor(rawCoins),
    gachaPulls,
    gachaRechargeAt,
    collection: normalizeCollectionMap(p.collection),
    createdAt: p.createdAt,
  };
}

interface ParsedUserDocResult {
  doc: FirestoreUserDoc;
  needsMigration: boolean;
}

function parseFirestoreUserDoc(value: unknown): ParsedUserDocResult | null {
  if (typeof value !== "object" || value === null) return null;
  const u = value as Record<string, unknown>;
  if (
    typeof u.id !== "string" ||
    typeof u.pseudo !== "string" ||
    !isUserRole(u.role) ||
    typeof u.createdAt !== "number" ||
    typeof u.updatedAt !== "number"
  ) {
    return null;
  }

  const hasNewCoins = typeof u.coins === "number" && Number.isInteger(u.coins) && u.coins >= 0;
  const hasLegacyPoints = typeof u.points === "number" && Number.isInteger(u.points) && u.points >= 0;
  if (!hasNewCoins && !hasLegacyPoints) return null;

  const hasNewPulls =
    typeof u.gachaPulls === "number" &&
    Number.isInteger(u.gachaPulls) &&
    u.gachaPulls >= 0 &&
    u.gachaPulls <= GACHA_MAX_PULLS &&
    (u.gachaRechargeAt === null || typeof u.gachaRechargeAt === "number");

  const coins = hasNewCoins ? (u.coins as number) : (u.points as number);
  const gachaPulls = hasNewPulls ? (u.gachaPulls as number) : GACHA_MAX_PULLS;
  const gachaRechargeAt = hasNewPulls && gachaPulls < GACHA_MAX_PULLS ? (u.gachaRechargeAt as number | null) : null;

  return {
    doc: {
      id: u.id,
      pseudo: u.pseudo,
      role: u.role,
      coins,
      gachaPulls,
      gachaRechargeAt,
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
    },
    needsMigration: !hasNewCoins || !hasNewPulls,
  };
}

interface ParsedCollectionDocResult {
  cards: Record<string, number>;
  needsMigration: boolean;
}

function parseFirestoreCollectionDoc(value: unknown): ParsedCollectionDocResult | null {
  if (typeof value !== "object" || value === null) return null;
  const c = value as Record<string, unknown>;
  if (
    typeof c.userId !== "string" ||
    !isCollectionMap(c.cards) ||
    typeof c.totalCards !== "number" ||
    typeof c.uniqueCards !== "number" ||
    typeof c.updatedAt !== "number"
  ) {
    return null;
  }
  const hasDuplicateCount = typeof c.duplicateCards === "number" && Number.isInteger(c.duplicateCards);
  return {
    cards: normalizeCollectionMap(c.cards),
    needsMigration: !hasDuplicateCount,
  };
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

export function normalizeGachaRecharge(profile: Profile, now = Date.now()): Profile {
  const state = getGachaState(profile, now);
  return {
    ...profile,
    gachaPulls: state.availablePulls,
    gachaRechargeAt: state.effectiveAnchor,
  };
}

export function toFirestoreUserDoc(profile: Profile, now = Date.now()): FirestoreUserDoc {
  const normalizedGacha = normalizeGachaRecharge(profile, now);
  return {
    id: normalizedGacha.id,
    pseudo: normalizedGacha.pseudo,
    role: normalizedGacha.role ?? "user",
    coins: Math.max(0, Math.floor(normalizedGacha.coins ?? STARTING_COINS)),
    gachaPulls: normalizedGacha.gachaPulls,
    gachaRechargeAt: normalizedGacha.gachaRechargeAt,
    createdAt: normalizedGacha.createdAt,
    updatedAt: now,
  };
}

export function toFirestoreUserCollectionDoc(profile: Profile, now = Date.now()): FirestoreUserCollectionDoc {
  const cards = normalizeCollectionMap(profile.collection);
  const counts = Object.values(cards);
  const totalCards = counts.reduce((sum, n) => sum + n, 0);
  const uniqueCards = counts.length;
  return {
    userId: profile.id,
    cards,
    totalCards,
    uniqueCards,
    duplicateCards: Math.max(0, totalCards - uniqueCards),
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
      const parsedProfile = parseProfile(value);
      if (parsedProfile) {
        result[id] = parsedProfile;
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

      const parsedUser = userSnap.exists() ? parseFirestoreUserDoc(userSnap.data()) : null;
      if (parsedUser) {
        const userDoc = parsedUser.doc;
        const parsedCollection = collectionSnap.exists() ? parseFirestoreCollectionDoc(collectionSnap.data()) : null;
        const hasCollectionDoc = parsedCollection !== null;
        const cards = parsedCollection ? parsedCollection.cards : normalizeCollectionMap(localExisting?.collection ?? {});

        let profile: Profile = normalizeGachaRecharge({
          id: userDoc.id,
          pseudo: userDoc.pseudo,
          role: userDoc.role,
          coins: userDoc.coins,
          gachaPulls: userDoc.gachaPulls,
          gachaRechargeAt: userDoc.gachaRechargeAt,
          collection: cards,
          createdAt: userDoc.createdAt,
        });

        const needsPseudoUpdate = Boolean(desiredPseudo && profile.pseudo !== desiredPseudo && !validatePseudo(desiredPseudo));
        if (needsPseudoUpdate && desiredPseudo) {
          profile = { ...profile, pseudo: desiredPseudo };
        }

        if (needsPseudoUpdate || !hasCollectionDoc || parsedUser.needsMigration || parsedCollection?.needsMigration) {
          await writeProfileToFirestore(db, profile);
        }

        cacheLocalProfile(profile);
        return profile;
      }

      // Migration douce depuis l'ancien document `profiles/{uid}`, le cache local, ou création d'un nouveau profil.
      const legacyRef = doc(db, LEGACY_PROFILES_COLLECTION, user.uid);
      const legacySnap = await getDoc(legacyRef);
      const legacyData = legacySnap.exists() ? parseProfile(legacySnap.data()) : null;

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

      const targetRole: UserRole =
        isTokenAdmin && devPreset?.role === "admin"
          ? "admin"
          : (base.role ?? "user") === "admin" && isTokenAdmin
            ? "admin"
            : "user";

      const created: Profile = normalizeGachaRecharge({
        ...base,
        role: targetRole,
        pseudo:
          desiredPseudo && base.pseudo !== desiredPseudo && !validatePseudo(desiredPseudo)
            ? desiredPseudo
            : base.pseudo,
        collection: normalizeCollectionMap(base.collection),
      });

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
    const normalized = normalizeGachaRecharge(localExisting);
    if (desiredPseudo && normalized.pseudo !== desiredPseudo && !validatePseudo(desiredPseudo)) {
      const updated: Profile = { ...normalized, pseudo: desiredPseudo };
      cacheLocalProfile(updated);
      return updated;
    }
    return normalized;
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
  if (existing) return normalizeGachaRecharge(existing);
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
  const now = Date.now();
  const normalizedGacha = normalizeGachaRecharge(profile, now);
  const normalizedProfile: Profile = {
    ...normalizedGacha,
    role: normalizedGacha.role ?? "user",
    coins: Math.max(0, Math.floor(normalizedGacha.coins)),
    collection: normalizeCollectionMap(normalizedGacha.collection),
  };
  cacheLocalProfile(normalizedProfile);

  if (db && auth?.currentUser?.uid === normalizedProfile.id) {
    try {
      await writeProfileToFirestore(db, normalizedProfile, now);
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
