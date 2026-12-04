// Référentiel Firestore des cartes (`cards/{cardId}`) avec leurs propriétés encodées en Base64.

import { collection, doc, getDoc, getDocs, writeBatch } from "firebase/firestore";
import { CARDS, CARDS_BY_ID, getCard, loadCatalog, loadShardsForCardIds } from "../data/cards";
import type { Card } from "../data/types";
import { decodeCardPropertiesBase64, encodeCardPropertiesBase64 } from "../lib/cardCodec";
import { auth, db, FIRESTORE_COLLECTIONS } from "../lib/firebase";

export const CARD_ENCODING = "base64-json" as const;
const FIRESTORE_BATCH_LIMIT = 400;

export interface FirestoreCardDoc {
  id: string;
  propertiesBase64: string;
  encoding: typeof CARD_ENCODING;
  updatedAt: number;
}

export function toFirestoreCardDoc(card: Card, now = Date.now()): FirestoreCardDoc {
  return {
    id: card.id,
    propertiesBase64: encodeCardPropertiesBase64(card),
    encoding: CARD_ENCODING,
    updatedAt: now,
  };
}

export function fromFirestoreCardDoc(value: unknown): Card | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (
    typeof raw.id !== "string" ||
    typeof raw.propertiesBase64 !== "string" ||
    raw.encoding !== CARD_ENCODING ||
    typeof raw.updatedAt !== "number"
  ) {
    return null;
  }
  const decoded = decodeCardPropertiesBase64(raw.propertiesBase64);
  if (!decoded || decoded.id !== raw.id) return null;
  return decoded;
}

export function buildCardCatalogDocs(cards: readonly Card[] = CARDS, now = Date.now()): FirestoreCardDoc[] {
  return cards.map((card) => toFirestoreCardDoc(card, now));
}

/**
 * Synchronise le catalogue Wikimaster vers la collection Firestore `cards` par lots
 * et supprime les anciennes cartes obsolètes qui ne figurent plus dans `CARDS`.
 */
export async function syncCardsCatalogToFirestore(): Promise<{ created: number; deleted: number }> {
  if (!db || !auth?.currentUser) return { created: 0, deleted: 0 };
  await loadCatalog();

  const firestore = db;
  const cardsRef = collection(firestore, FIRESTORE_COLLECTIONS.cards);
  const snapshot = await getDocs(cardsRef);
  const existingIds = new Set(snapshot.docs.map((d) => d.id));

  const obsoleteIds = snapshot.docs.map((d) => d.id).filter((id) => !CARDS_BY_ID.has(id));
  const missing = CARDS.filter((card) => !existingIds.has(card.id));

  for (let i = 0; i < obsoleteIds.length; i += FIRESTORE_BATCH_LIMIT) {
    const batch = writeBatch(firestore);
    for (const id of obsoleteIds.slice(i, i + FIRESTORE_BATCH_LIMIT)) {
      batch.delete(doc(firestore, FIRESTORE_COLLECTIONS.cards, id));
    }
    await batch.commit();
  }

  const now = Date.now();
  for (let i = 0; i < missing.length; i += FIRESTORE_BATCH_LIMIT) {
    const batch = writeBatch(firestore);
    for (const card of missing.slice(i, i + FIRESTORE_BATCH_LIMIT)) {
      batch.set(doc(firestore, FIRESTORE_COLLECTIONS.cards, card.id), toFirestoreCardDoc(card, now));
    }
    await batch.commit();
  }

  return { created: missing.length, deleted: obsoleteIds.length };
}

/**
 * Récupère le catalogue des cartes depuis Firestore en décodant leurs propriétés Base64,
 * avec repli sur le catalogue local `CARDS` si Firestore est indisponible ou vide.
 */
export async function fetchCardsCatalog(): Promise<Card[]> {
  if (!db) return [...(await loadCatalog())];

  try {
    const snapshot = await getDocs(collection(db, FIRESTORE_COLLECTIONS.cards));
    const decoded: Card[] = [];
    for (const docSnap of snapshot.docs) {
      const card = fromFirestoreCardDoc(docSnap.data());
      if (card) decoded.push(card);
    }
    return decoded.length > 0 ? decoded : [...(await loadCatalog())];
  } catch {
    return [...(await loadCatalog())];
  }
}

/**
 * Récupère une carte par son identifiant depuis Firestore (`cards/{cardId}`)
 * en décodant `propertiesBase64`, avec repli sur le catalogue local.
 */
export async function getCardFromFirestore(cardId: string): Promise<Card | undefined> {
  if (!db) {
    await loadShardsForCardIds([cardId]);
    return getCard(cardId);
  }

  try {
    const snap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.cards, cardId));
    if (snap.exists()) {
      const decoded = fromFirestoreCardDoc(snap.data());
      if (decoded) return decoded;
    }
  } catch {
    // Repli sur le catalogue local en cas d'erreur réseau ou hors-ligne.
  }

  await loadShardsForCardIds([cardId]);
  return getCard(cardId);
}
