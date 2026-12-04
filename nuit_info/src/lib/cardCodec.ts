// Encodage et décodage UTF-8 Base64 des propriétés d'une carte pour le stockage Firestore (`cards/{cardId}`).

import { RARITIES, type RarityId } from "../data/rarities";
import {
  CATEGORIES,
  type Card,
  type CardAvailability,
  type CardStats,
  type CardStatus,
  type CasinoGameId,
  type CategoryId,
} from "../data/types";

export interface CardBase64Payload {
  id: string;
  nom: string;
  description: string;
  annee: string;
  categorie: CategoryId;
  rarete: RarityId;
  illustration: string;
  imageUrl?: string;
  origine?: string;
  statut?: CardStatus;
  disponible?: CardAvailability;
  statistiques: CardStats;
  valeurCoinsDefausse: number;
  prospective?: boolean;
  casinoExclusive?: CasinoGameId;
}

const VALID_CASINO_GAMES = new Set<CasinoGameId>(["slot", "blackjack", "roulette"]);
const VALID_STATUSES = new Set<CardStatus>(["reel", "imagine", "annonce"]);
const VALID_AVAILABILITIES = new Set<CardAvailability>(["pull", "casino"]);

/** Encode une chaîne UTF-8 (accents, emojis…) en Base64 standard. */
export function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

/** Décode une chaîne Base64 standard vers une chaîne UTF-8. */
export function decodeUtf8Base64(base64: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isValidStat(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;
}

function isCardStats(value: unknown): value is CardStats {
  if (!isRecord(value)) return false;
  return isValidStat(value.impact) && isValidStat(value.innovation) && isValidStat(value.portee);
}

export function isValidCardProperties(value: unknown): value is Card {
  if (!isRecord(value)) return false;
  if (
    typeof value.id !== "string" ||
    value.id.length === 0 ||
    typeof value.nom !== "string" ||
    typeof value.description !== "string" ||
    typeof value.annee !== "string" ||
    typeof value.illustration !== "string"
  ) {
    return false;
  }

  if (typeof value.categorie !== "string" || !(value.categorie in CATEGORIES)) {
    return false;
  }
  if (typeof value.rarete !== "string" || !(value.rarete in RARITIES)) {
    return false;
  }
  if (!isCardStats(value.statistiques)) {
    return false;
  }
  const rawDiscard = value.valeurCoinsDefausse ?? value.valeurPointsDefausse;
  if (
    typeof rawDiscard !== "number" ||
    !Number.isInteger(rawDiscard) ||
    rawDiscard < 0
  ) {
    return false;
  }
  if (value.imageUrl !== undefined && typeof value.imageUrl !== "string") {
    return false;
  }
  if (value.origine !== undefined && typeof value.origine !== "string") {
    return false;
  }
  if (value.statut !== undefined && (typeof value.statut !== "string" || !VALID_STATUSES.has(value.statut as CardStatus))) {
    return false;
  }
  if (
    value.disponible !== undefined &&
    (typeof value.disponible !== "string" || !VALID_AVAILABILITIES.has(value.disponible as CardAvailability))
  ) {
    return false;
  }
  if (value.prospective !== undefined && typeof value.prospective !== "boolean") {
    return false;
  }
  if (
    value.casinoExclusive !== undefined &&
    (typeof value.casinoExclusive !== "string" || !VALID_CASINO_GAMES.has(value.casinoExclusive as CasinoGameId))
  ) {
    return false;
  }

  return true;
}

/** Sérialise toutes les propriétés d'une carte en JSON UTF-8 encodé en Base64. */
export function encodeCardPropertiesBase64(card: Card): string {
  const payload: CardBase64Payload = {
    id: card.id,
    nom: card.nom,
    description: card.description,
    annee: card.annee,
    categorie: card.categorie,
    rarete: card.rarete,
    illustration: card.illustration,
    ...(card.imageUrl !== undefined ? { imageUrl: card.imageUrl } : {}),
    ...(card.origine !== undefined ? { origine: card.origine } : {}),
    ...(card.statut !== undefined ? { statut: card.statut } : {}),
    ...(card.disponible !== undefined ? { disponible: card.disponible } : {}),
    statistiques: {
      impact: card.statistiques.impact,
      innovation: card.statistiques.innovation,
      portee: card.statistiques.portee,
    },
    valeurCoinsDefausse: card.valeurCoinsDefausse,
    ...(card.prospective !== undefined ? { prospective: card.prospective } : {}),
    ...(card.casinoExclusive !== undefined ? { casinoExclusive: card.casinoExclusive } : {}),
  };

  return encodeUtf8Base64(JSON.stringify(payload));
}

/** Décode et valide les propriétés Base64 d'une carte ; renvoie null si invalide ou corrompu. */
export function decodeCardPropertiesBase64(base64: string): Card | null {
  try {
    const json = decodeUtf8Base64(base64);
    const parsed: unknown = JSON.parse(json);
    if (!isValidCardProperties(parsed)) return null;
    const rawRecord = parsed as unknown as Record<string, unknown>;
    const discardCoins =
      typeof rawRecord.valeurCoinsDefausse === "number"
        ? rawRecord.valeurCoinsDefausse
        : (rawRecord.valeurPointsDefausse as number);
    return {
      ...parsed,
      valeurCoinsDefausse: discardCoins,
      statistiques: { ...parsed.statistiques },
    };
  } catch {
    return null;
  }
}
