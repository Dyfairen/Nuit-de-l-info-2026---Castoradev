// État utilisateur : type du profil et fonctions pures (sans effet de bord).
// Les pages modifient un profil avec ces fonctions, puis l'enregistrent via profileRepo.

import { getCard } from "../data/cards";

/** Délai entre deux tirages gratuits du gacha (à ajuster en partie 3). */
export const GACHA_COOLDOWN_MS = 4 * 60 * 60 * 1000;

/** Points offerts à la création d'un profil. */
export const STARTING_POINTS = 100;

export type UserRole = "admin" | "user";

export interface Profile {
  id: string;
  pseudo: string;
  role: UserRole;
  points: number;
  /** Date du dernier tirage gratuit (epoch ms), null si jamais tiré. */
  lastGachaPullAt: number | null;
  /** Nombre d'exemplaires possédés par id de carte. */
  collection: Record<string, number>;
  createdAt: number;
}

export function profileIdFromPseudo(pseudo: string): string {
  return pseudo.trim().toLowerCase();
}

export function createProfile(
  pseudo: string,
  now = Date.now(),
  id = profileIdFromPseudo(pseudo),
  role: UserRole = "user",
): Profile {
  return {
    id,
    pseudo: pseudo.trim(),
    role,
    points: STARTING_POINTS,
    lastGachaPullAt: null,
    collection: {},
    createdAt: now,
  };
}

// ——— Collection ———

export function getCopies(profile: Profile, cardId: string): number {
  return profile.collection[cardId] ?? 0;
}

export interface AddCardResult {
  profile: Profile;
  /** true si le joueur ne possédait pas encore cette carte. */
  isNew: boolean;
}

export function addCard(profile: Profile, cardId: string, count = 1): AddCardResult {
  if (!getCard(cardId)) throw new Error(`Carte inconnue : ${cardId}`);
  const before = getCopies(profile, cardId);
  return {
    profile: {
      ...profile,
      collection: { ...profile.collection, [cardId]: before + count },
    },
    isNew: before === 0,
  };
}

export interface DiscardOptions {
  /** Si true, interdit de défausser le dernier exemplaire (ne défausse que les doublons). */
  keepOne?: boolean;
}

/** Nombre maximum d'exemplaires défaussables pour une carte. */
export function discardableCopies(profile: Profile, cardId: string, { keepOne = false }: DiscardOptions = {}): number {
  const copies = getCopies(profile, cardId);
  return keepOne ? Math.max(0, copies - 1) : copies;
}

/** Points gagnés si l'on défausse `count` exemplaires (pour l'afficher avant confirmation). */
export function discardValue(cardId: string, count: number): number {
  const card = getCard(cardId);
  if (!card) throw new Error(`Carte inconnue : ${cardId}`);
  return card.valeurPointsDefausse * count;
}

export interface DiscardResult {
  profile: Profile;
  pointsGagnes: number;
}

export function discard(profile: Profile, cardId: string, count: number, options: DiscardOptions = {}): DiscardResult {
  if (!Number.isInteger(count) || count <= 0) throw new Error("Le nombre d'exemplaires à défausser doit être un entier positif.");
  const max = discardableCopies(profile, cardId, options);
  if (count > max) throw new Error(`Impossible de défausser ${count} exemplaire(s) : ${max} disponible(s).`);

  const pointsGagnes = discardValue(cardId, count);
  const collection = { ...profile.collection };
  const restant = getCopies(profile, cardId) - count;
  if (restant > 0) collection[cardId] = restant;
  else delete collection[cardId];

  return {
    profile: { ...profile, collection, points: profile.points + pointsGagnes },
    pointsGagnes,
  };
}

// ——— Points ———

export function spendPoints(profile: Profile, amount: number): Profile {
  if (amount < 0) throw new Error("Montant négatif.");
  if (profile.points < amount) throw new Error("Points insuffisants.");
  return { ...profile, points: profile.points - amount };
}

// ——— Cooldown du gacha ———

/** Temps restant (ms) avant le prochain tirage gratuit ; 0 si disponible. */
export function cooldownRemaining(profile: Profile, now = Date.now()): number {
  if (profile.lastGachaPullAt === null) return 0;
  return Math.max(0, profile.lastGachaPullAt + GACHA_COOLDOWN_MS - now);
}

export function canPull(profile: Profile, now = Date.now()): boolean {
  return cooldownRemaining(profile, now) === 0;
}

export function markPulled(profile: Profile, now = Date.now()): Profile {
  if (!canPull(profile, now)) throw new Error("Le tirage est encore en recharge.");
  return { ...profile, lastGachaPullAt: now };
}

// ——— Statistiques ———

export function collectionStats(profile: Profile, totalCards: number) {
  const counts = Object.values(profile.collection);
  return {
    decouvertes: counts.filter((n) => n > 0).length,
    total: totalCards,
    doublons: counts.reduce((sum, n) => sum + Math.max(0, n - 1), 0),
  };
}
