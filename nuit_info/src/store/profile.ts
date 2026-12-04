// État utilisateur : type du profil et fonctions pures (sans effet de bord).
// Les pages modifient un profil avec ces fonctions, puis l'enregistrent via profileRepo.

import { getCard } from "../data/cards";

/** Nombre de cartes tirées par pack gacha. */
export const GACHA_CARDS_PER_PULL = 5;

/** Capacité maximale de tirages stockables. */
export const GACHA_MAX_PULLS = 10;

/** Délai de régénération de +1 tirage (10 minutes). */
export const GACHA_RECHARGE_INTERVAL_MS = 10 * 60 * 1000;

/** Coins offerts à la création d'un profil. */
export const STARTING_COINS = 100;

/** Plafond maximal de coins détenus par un compte. */
export const MAX_COINS = 1_000_000_000;

/** Borne un solde de coins entre 0 et `MAX_COINS`. */
export function clampCoins(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.max(0, Math.min(MAX_COINS, Math.floor(amount)));
}

/** Formate un montant de coins avec séparateurs de milliers (ex. « 1 000 000 000 »). */
export function formatCoins(amount: number): string {
  if (!Number.isFinite(amount)) return "0";
  return Math.trunc(amount).toLocaleString("fr-FR");
}

/** Formate un montant de coins de façon compacte pour les espaces exigus (ex. « 1 Md », « 250 M », « 10 k »). */
export function formatCompactCoins(amount: number): string {
  if (!Number.isFinite(amount)) return "0";
  const sign = amount < 0 ? "-" : "";
  const abs = Math.trunc(Math.abs(amount));
  const fmt = (value: number, suffix: string) => {
    const rounded = Math.round(value * 10) / 10;
    const text = Number.isInteger(rounded)
      ? String(rounded)
      : rounded.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
    return `${sign}${text}\u00A0${suffix}`;
  };
  if (abs >= 1_000_000_000) return fmt(abs / 1_000_000_000, "Md");
  if (abs >= 1_000_000) return fmt(abs / 1_000_000, "M");
  if (abs >= 1_000) return fmt(abs / 1_000, "k");
  return `${sign}${abs}`;
}

/** Affiche le solde exact sous 1 million puis une forme compacte au-delà pour les barres de navigation. */
export function formatBadgeCoins(amount: number): string {
  if (!Number.isFinite(amount)) return "0";
  return Math.abs(amount) >= 1_000_000 ? formatCompactCoins(amount) : formatCoins(amount);
}

export type UserRole = "admin" | "user";

export interface Profile {
  id: string;
  pseudo: string;
  role: UserRole;
  coins: number;
  /** Nombre de tirages enregistrés lors du dernier horodatage (0..GACHA_MAX_PULLS). */
  gachaPulls: number;
  /** Horodatage (epoch ms) de début du cycle de recharge en cours, ou null si stock plein (10/10). */
  gachaRechargeAt: number | null;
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
    coins: STARTING_COINS,
    gachaPulls: GACHA_MAX_PULLS,
    gachaRechargeAt: null,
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

export interface AddCardsEntry {
  cardId: string;
  isNew: boolean;
  copiesBefore: number;
  copiesAfter: number;
}

export interface AddCardsResult {
  profile: Profile;
  entries: AddCardsEntry[];
}

/**
 * Ajoute un lot de cartes à la collection en gérant correctement les doublons
 * y compris lorsqu'une même carte apparaît plusieurs fois dans le même tirage.
 */
export function addCards(profile: Profile, cardIds: readonly string[]): AddCardsResult {
  const nextCollection = { ...profile.collection };
  const entries: AddCardsEntry[] = [];

  for (const cardId of cardIds) {
    if (!getCard(cardId)) throw new Error(`Carte inconnue : ${cardId}`);
    const copiesBefore = nextCollection[cardId] ?? 0;
    const copiesAfter = copiesBefore + 1;
    nextCollection[cardId] = copiesAfter;
    entries.push({
      cardId,
      isNew: copiesBefore === 0,
      copiesBefore,
      copiesAfter,
    });
  }

  return {
    profile: { ...profile, collection: nextCollection },
    entries,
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

/** Coins gagnés si l'on défausse `count` exemplaires (pour l'afficher avant confirmation). */
export function discardValue(cardId: string, count: number): number {
  const card = getCard(cardId);
  if (!card) throw new Error(`Carte inconnue : ${cardId}`);
  return card.valeurCoinsDefausse * count;
}

export interface DiscardResult {
  profile: Profile;
  coinsGagnes: number;
}

export function discard(profile: Profile, cardId: string, count: number, options: DiscardOptions = {}): DiscardResult {
  if (!Number.isInteger(count) || count <= 0) throw new Error("Le nombre d'exemplaires à défausser doit être un entier positif.");
  const max = discardableCopies(profile, cardId, options);
  if (count > max) throw new Error(`Impossible de défausser ${count} exemplaire(s) : ${max} disponible(s).`);

  const coinsGagnes = discardValue(cardId, count);
  const collection = { ...profile.collection };
  const restant = getCopies(profile, cardId) - count;
  if (restant > 0) collection[cardId] = restant;
  else delete collection[cardId];

  return {
    profile: { ...profile, collection, coins: clampCoins(profile.coins + coinsGagnes) },
    coinsGagnes,
  };
}

/**
 * Se débarrasser d'une carte : tous ses exemplaires sont retirés de la collection, sans gain de coins.
 * (Le masquage dans l'album jusqu'au prochain tirage est géré par src/store/preferencesRepo.ts.)
 */
export function throwAwayCard(profile: Profile, cardId: string): Profile {
  if (getCopies(profile, cardId) <= 0) throw new Error("Vous ne possédez pas cette carte.");
  const collection = { ...profile.collection };
  delete collection[cardId];
  return { ...profile, collection };
}

// ——— Coins ———

export function spendCoins(profile: Profile, amount: number): Profile {
  if (amount < 0) throw new Error("Montant négatif.");
  if (profile.coins < amount) throw new Error("Coins insuffisants.");
  return { ...profile, coins: clampCoins(profile.coins - amount) };
}

export function addCoins(profile: Profile, amount: number): Profile {
  if (amount < 0) throw new Error("Montant négatif.");
  return { ...profile, coins: clampCoins(profile.coins + amount) };
}

// ——— Stock et recharge du gacha (max 10, +1 toutes les 10 min) ———

export interface GachaRechargeState {
  availablePulls: number;
  maxPulls: number;
  /** Temps restant (ms) avant le prochain +1 tirage ; 0 si le stock est déjà à 10/10. */
  nextRechargeMs: number;
  /** Temps restant (ms) pour atteindre le stock maximal de 10 tirages. */
  fullRechargeMs: number;
  isFull: boolean;
  /** Ancre temporelle du cycle de 10 min en cours, ou null si stock plein. */
  effectiveAnchor: number | null;
}

export function getGachaState(profile: Profile, now = Date.now()): GachaRechargeState {
  const storedPulls = Math.max(0, Math.min(GACHA_MAX_PULLS, Math.floor(profile.gachaPulls)));

  if (storedPulls >= GACHA_MAX_PULLS || profile.gachaRechargeAt === null) {
    return {
      availablePulls: GACHA_MAX_PULLS,
      maxPulls: GACHA_MAX_PULLS,
      nextRechargeMs: 0,
      fullRechargeMs: 0,
      isFull: true,
      effectiveAnchor: null,
    };
  }

  const elapsed = Math.max(0, now - profile.gachaRechargeAt);
  const regenerated = Math.floor(elapsed / GACHA_RECHARGE_INTERVAL_MS);
  const availablePulls = Math.min(GACHA_MAX_PULLS, storedPulls + regenerated);

  if (availablePulls >= GACHA_MAX_PULLS) {
    return {
      availablePulls: GACHA_MAX_PULLS,
      maxPulls: GACHA_MAX_PULLS,
      nextRechargeMs: 0,
      fullRechargeMs: 0,
      isFull: true,
      effectiveAnchor: null,
    };
  }

  const effectiveAnchor = profile.gachaRechargeAt + regenerated * GACHA_RECHARGE_INTERVAL_MS;
  const remainder = elapsed % GACHA_RECHARGE_INTERVAL_MS;
  const nextRechargeMs = GACHA_RECHARGE_INTERVAL_MS - remainder;
  const pullsMissing = GACHA_MAX_PULLS - availablePulls;
  const fullRechargeMs = nextRechargeMs + (pullsMissing - 1) * GACHA_RECHARGE_INTERVAL_MS;

  return {
    availablePulls,
    maxPulls: GACHA_MAX_PULLS,
    nextRechargeMs,
    fullRechargeMs,
    isFull: false,
    effectiveAnchor,
  };
}

/** Temps restant (ms) avant le prochain +1 tirage ; 0 si stock plein. */
export function nextRechargeRemaining(profile: Profile, now = Date.now()): number {
  return getGachaState(profile, now).nextRechargeMs;
}

export function canPull(profile: Profile, now = Date.now()): boolean {
  return getGachaState(profile, now).availablePulls > 0;
}

export function markPulled(profile: Profile, now = Date.now()): Profile {
  const state = getGachaState(profile, now);
  if (state.availablePulls <= 0) {
    throw new Error("Aucun tirage disponible pour le moment. Recharge en cours.");
  }
  const nextPulls = state.availablePulls - 1;
  const nextAnchor = state.effectiveAnchor ?? now;
  return {
    ...profile,
    gachaPulls: nextPulls,
    gachaRechargeAt: nextAnchor,
  };
}

// ——— Statistiques ———

export function collectionStats(profile: Profile, totalCards: number) {
  const counts = Object.values(profile.collection);
  const decouvertes = counts.filter((n) => n > 0).length;
  const totalExemplaires = counts.reduce((sum, n) => sum + Math.max(0, n), 0);
  const doublons = counts.reduce((sum, n) => sum + Math.max(0, n - 1), 0);
  const modelesAvecDoublons = counts.filter((n) => n > 1).length;
  return {
    decouvertes,
    total: totalCards,
    totalExemplaires,
    doublons,
    modelesAvecDoublons,
  };
}
