// Persistance des profils : seul module qui touche au stockage.
// L'identité est gérée par Firebase Auth (UID) et les données sont persistées dans Cloud Firestore
// sur deux collections distinctes :
// - `users/{uid}` : données utilisateur (id, pseudo, role, coins, gachaPulls, gachaRechargeAt, createdAt, updatedAt)
// - `collections/{uid}` : collection de cartes possédées (userId, cards, totalCards, uniqueCards, duplicateCards, updatedAt)
// avec un cache localStorage en repli hors-ligne.

import {
  deleteUser,
  EmailAuthProvider,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { doc, getDoc, onSnapshot, runTransaction, writeBatch, type Firestore } from "firebase/firestore";
import {
  buildDevProfile,
  clearDevSessionAccount,
  findDevAccountByEmail,
  findDevAccountByUid,
  getDevSessionAccount,
} from "../auth/devAccounts";
import { auth, db, FIRESTORE_COLLECTIONS } from "../lib/firebase";
import { getCard, isCatalogLoaded, isValidCardIdFormat } from "../data/cards";
import {
  clampCoins,
  createProfile,
  GACHA_MAX_PULLS,
  getGachaState,
  MAX_COINS,
  STARTING_COINS,
  type Profile,
  type UserRole,
} from "./profile";

const PROFILES_KEY = "castordevs:v1:profiles";
const LEGACY_PROFILES_COLLECTION = "profiles";

/** Événement émis quand le profil ou la session change (écouté par le Header et les pages). */
export const PROFILE_UPDATED_EVENT = "castordevs:profile-updated";

let activeProfileCache: Profile | null = null;
const inFlightEnsureByUid = new Map<string, Promise<Profile>>();

/** Retourne le profil déjà synchronisé en mémoire s'il correspond à la session active (zéro requête réseau). */
export function getCachedProfile(): Profile | null {
  if (!activeProfileCache) return null;
  if (auth?.currentUser && auth.currentUser.uid !== activeProfileCache.id) return null;
  return activeProfileCache;
}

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
    coins: clampCoins(rawCoins),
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

  const rawCoins = hasNewCoins ? (u.coins as number) : (u.points as number);
  const coins = clampCoins(rawCoins);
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
    needsMigration: !hasNewCoins || !hasNewPulls || rawCoins > MAX_COINS,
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
  const catalogReady = isCatalogLoaded();
  for (const [cardId, count] of Object.entries(collection)) {
    const valid = catalogReady ? Boolean(getCard(cardId)) : isValidCardIdFormat(cardId);
    if (typeof count === "number" && Number.isInteger(count) && count > 0 && valid) {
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
    coins: clampCoins(normalizedGacha.coins ?? STARTING_COINS),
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
  const desiredPseudo = pseudo?.trim();
  if (!desiredPseudo) {
    const existingInFlight = inFlightEnsureByUid.get(user.uid);
    if (existingInFlight) return existingInFlight;
  }

  const run = async (): Promise<Profile> => {
    const localProfiles = readLocalProfiles();
    const localExisting = localProfiles[user.uid];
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
          activeProfileCache = profile;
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
        activeProfileCache = created;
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
        activeProfileCache = updated;
        return updated;
      }
      activeProfileCache = normalized;
      return normalized;
    }
    const created = devPreset
      ? { ...buildDevProfile(devPreset), id: user.uid }
      : createProfile(desiredPseudo || defaultPseudo(user), Date.now(), user.uid);
    cacheLocalProfile(created);
    activeProfileCache = created;
    return created;
  };

  if (desiredPseudo) return run();

  const promise = run().finally(() => {
    inFlightEnsureByUid.delete(user.uid);
  });
  inFlightEnsureByUid.set(user.uid, promise);
  return promise;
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

/** Minimisation (RGPD) : à la déconnexion, on efface aussi les copies locales du profil et des préférences. */
function clearLocalAccountCache(): void {
  try {
    localStorage.removeItem(PROFILES_KEY);
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("castordevs:v1:preferences:")) localStorage.removeItem(key);
    }
  } catch {
    // stockage indisponible : rien à effacer
  }
}

export async function logout(): Promise<void> {
  activeProfileCache = null;
  clearDevSessionAccount();
  if (auth) await signOut(auth);
  clearLocalAccountCache();
}

export async function saveProfile(profile: Profile): Promise<Profile> {
  const now = Date.now();
  const normalizedGacha = normalizeGachaRecharge(profile, now);
  const normalizedProfile: Profile = {
    ...normalizedGacha,
    role: normalizedGacha.role ?? "user",
    coins: clampCoins(normalizedGacha.coins),
    collection: normalizeCollectionMap(normalizedGacha.collection),
  };
  cacheLocalProfile(normalizedProfile);
  activeProfileCache = normalizedProfile;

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

/**
 * Exécute une mutation atomique sur `users/{uid}` et `collections/{uid}` via une transaction Firestore.
 * Empêche deux machines ou onglets simultanés de consommer un même tirage en double ou d'écraser leurs cartes.
 */
export async function runProfileTransaction<T>(
  fallbackProfile: Profile,
  mutate: (latest: Profile, now: number) => { profile: Profile; result: T },
): Promise<{ profile: Profile; result: T }> {
  const now = Date.now();

  if (db && auth?.currentUser?.uid === fallbackProfile.id) {
    const firestore = db;
    const userRef = doc(firestore, FIRESTORE_COLLECTIONS.users, fallbackProfile.id);
    const collectionRef = doc(firestore, FIRESTORE_COLLECTIONS.collections, fallbackProfile.id);

    const outcome = await runTransaction(firestore, async (tx) => {
      const [userSnap, collectionSnap] = await Promise.all([tx.get(userRef), tx.get(collectionRef)]);
      const parsedUser = userSnap.exists() ? parseFirestoreUserDoc(userSnap.data()) : null;
      const parsedCollection = collectionSnap.exists() ? parseFirestoreCollectionDoc(collectionSnap.data()) : null;

      const latest: Profile = parsedUser
        ? normalizeGachaRecharge(
            {
              id: parsedUser.doc.id,
              pseudo: parsedUser.doc.pseudo,
              role: parsedUser.doc.role,
              coins: parsedUser.doc.coins,
              gachaPulls: parsedUser.doc.gachaPulls,
              gachaRechargeAt: parsedUser.doc.gachaRechargeAt,
              collection: parsedCollection ? parsedCollection.cards : {},
              createdAt: parsedUser.doc.createdAt,
            },
            now,
          )
        : normalizeGachaRecharge(fallbackProfile, now);

      const { profile: mutated, result } = mutate(latest, now);
      const normalizedGacha = normalizeGachaRecharge(mutated, now);
      const nextProfile: Profile = {
        ...normalizedGacha,
        role: normalizedGacha.role ?? "user",
        coins: clampCoins(normalizedGacha.coins),
        collection: normalizeCollectionMap(normalizedGacha.collection),
      };

      tx.set(userRef, toFirestoreUserDoc(nextProfile, now));
      tx.set(collectionRef, toFirestoreUserCollectionDoc(nextProfile, now));

      return { profile: nextProfile, result };
    });

    cacheLocalProfile(outcome.profile);
    activeProfileCache = outcome.profile;
    return outcome;
  }

  const { profile: mutated, result } = mutate(normalizeGachaRecharge(fallbackProfile, now), now);
  const saved = await saveProfile(mutated);
  return { profile: saved, result };
}

/**
 * Écoute en temps réel les documents Firestore `users/{uid}` et `collections/{uid}`
 * pour synchroniser automatiquement plusieurs machines ou onglets connectés sur le même compte.
 */
export function subscribeToProfile(userId: string, onProfile: (profile: Profile) => void): () => void {
  if (!db || auth?.currentUser?.uid !== userId) {
    return () => {};
  }

  const firestore = db;
  const userRef = doc(firestore, FIRESTORE_COLLECTIONS.users, userId);
  const collectionRef = doc(firestore, FIRESTORE_COLLECTIONS.collections, userId);

  let latestUser: FirestoreUserDoc | null = null;
  let latestCards: Record<string, number> | null = null;

  const emitIfReady = () => {
    if (!latestUser || latestCards === null) return;
    const synced = normalizeGachaRecharge({
      id: latestUser.id,
      pseudo: latestUser.pseudo,
      role: latestUser.role,
      coins: latestUser.coins,
      gachaPulls: latestUser.gachaPulls,
      gachaRechargeAt: latestUser.gachaRechargeAt,
      collection: latestCards,
      createdAt: latestUser.createdAt,
    });
    cacheLocalProfile(synced);
    activeProfileCache = synced;
    onProfile(synced);
  };

  const unsubUser = onSnapshot(
    userRef,
    (snap) => {
      if (!snap.exists()) return;
      const parsed = parseFirestoreUserDoc(snap.data());
      if (parsed) {
        latestUser = parsed.doc;
        emitIfReady();
      }
    },
    () => {
      // Ignore les erreurs transitoires d'écoute temps réel.
    },
  );

  const unsubCollection = onSnapshot(
    collectionRef,
    (snap) => {
      if (!snap.exists()) {
        latestCards = {};
        emitIfReady();
        return;
      }
      const parsed = parseFirestoreCollectionDoc(snap.data());
      if (parsed) {
        latestCards = parsed.cards;
        emitIfReady();
      }
    },
    () => {
      // Ignore les erreurs transitoires d'écoute temps réel.
    },
  );

  return () => {
    unsubUser();
    unsubCollection();
  };
}

export interface AccountAuthInfo {
  provider: "password" | "google" | "dev" | "unknown";
  email: string | null;
  requiresPassword: boolean;
}

export function getAccountAuthInfo(): AccountAuthInfo {
  const user = auth?.currentUser;
  if (user) {
    const providerIds = user.providerData.map((p) => p.providerId);
    if (providerIds.includes("password")) {
      return { provider: "password", email: user.email, requiresPassword: true };
    }
    if (providerIds.includes("google.com")) {
      return { provider: "google", email: user.email, requiresPassword: false };
    }
    return { provider: "unknown", email: user.email, requiresPassword: false };
  }

  const devSession = getDevSessionAccount();
  if (devSession) {
    return { provider: "dev", email: devSession.email, requiresPassword: true };
  }

  return { provider: "unknown", email: null, requiresPassword: false };
}

export interface DeleteProfileOptions {
  password?: string;
}

/**
 * Supprime définitivement le compte (Firebase Auth + documents Firestore + cache local)
 * après validation de l'identité de l'utilisateur (« Conforme by design »).
 */
export async function deleteProfile(id: string, options: DeleteProfileOptions = {}): Promise<void> {
  const currentUser = auth?.currentUser;

  if (currentUser && currentUser.uid === id) {
    const providerIds = currentUser.providerData.map((p) => p.providerId);
    const usesPassword = providerIds.includes("password");
    const usesGoogle = providerIds.includes("google.com");

    if (usesPassword && currentUser.email) {
      const rawPassword = options.password ?? "";
      if (!rawPassword) {
        throw new Error("Veuillez saisir votre mot de passe pour confirmer la suppression.");
      }
      const devPreset = findDevAccountByEmail(currentUser.email);
      const effectivePassword =
        devPreset && rawPassword === devPreset.password ? devPreset.firebasePassword : rawPassword;

      const credential = EmailAuthProvider.credential(currentUser.email, effectivePassword);
      await reauthenticateWithCredential(currentUser, credential);
    } else if (usesGoogle) {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      await reauthenticateWithPopup(currentUser, provider);
    }

    if (db) {
      const batch = writeBatch(db);
      batch.delete(doc(db, FIRESTORE_COLLECTIONS.users, id));
      batch.delete(doc(db, FIRESTORE_COLLECTIONS.collections, id));
      batch.delete(doc(db, LEGACY_PROFILES_COLLECTION, id));
      // Préférences (réglages de Henri, cartes jetées) : voir src/store/preferencesRepo.ts
      batch.delete(doc(db, "preferences", id));
      await batch.commit();
    }

    try {
      await deleteUser(currentUser);
    } catch (err) {
      if (auth) await signOut(auth).catch(() => undefined);
      throw err;
    }
  } else {
    const devSession = getDevSessionAccount();
    if (devSession?.uid === id) {
      const devAccount = findDevAccountByUid(id);
      if (devAccount && options.password !== devAccount.password) {
        throw new Error("Mot de passe incorrect.");
      }
      clearDevSessionAccount();
    }
  }

  removeLocalProfile(id);
  if (activeProfileCache?.id === id) activeProfileCache = null;
  try {
    localStorage.removeItem(`castordevs:v1:preferences:${id}`);
  } catch {
    // Ignoré.
  }
}
