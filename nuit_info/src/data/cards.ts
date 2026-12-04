// Chargement dynamique et fragmenté du catalogue Wikimaster (13 fragments par galerie).
// Aucun fragment n'est inclus dans le chunk initial `index-*.js` : les données sont
// chargées paresseusement uniquement lorsque le joueur accède au Gacha, à la Collection ou au Casino.

import {
  ALL_CASINO_UNIQUE_CARDS,
  buildCardFromRow,
  CASINO_EXCLUSIVE_CARDS,
  CASINO_UNIQUE_TIERS,
  CATEGORY_IDS,
  categoryFromCardId,
  FEATURED_CARDS,
  isValidCardIdFormat,
  RARITY_TOTAL_COUNTS,
  SHOWCASE_CARDS,
  STARTER_DECK_COLLECTION,
  TIMELINE_CARDS,
  TOTAL_CARDS_COUNT,
  type CasinoUniqueTier,
  type CompactCardRow,
} from "./catalogMeta";
import type { Card, CategoryId } from "./types";

interface ShardPayload {
  rows: (string | number)[][];
}

type ShardLoader = () => Promise<{ default: ShardPayload }>;

const SHARD_LOADERS: Record<CategoryId, ShardLoader> = {
  ecologie: () => import("./shards/ecologie.json"),
  europe: () => import("./shards/europe.json"),
  defense: () => import("./shards/defense.json"),
  sante: () => import("./shards/sante.json"),
  numerique: () => import("./shards/numerique.json"),
  espace: () => import("./shards/espace.json"),
  energie: () => import("./shards/energie.json"),
  mobilite: () => import("./shards/mobilite.json"),
  alimentation: () => import("./shards/alimentation.json"),
  societe: () => import("./shards/societe.json"),
  science: () => import("./shards/science.json"),
  inventeurs: () => import("./shards/inventeurs.json"),
  hasards: () => import("./shards/hasards.json"),
};

/** Catalogue chargé en mémoire (vide tant qu'aucun fragment n'a été chargé). */
export const CARDS: Card[] = [];

/** Index par identifiant (pré-rempli avec les 18 cartes mises en avant). */
export const CARDS_BY_ID: Map<string, Card> = new Map(FEATURED_CARDS.map((c) => [c.id, c]));

const loadedShards = new Map<CategoryId, Card[]>();
const shardPromises = new Map<CategoryId, Promise<readonly Card[]>>();
let fullCatalogPromise: Promise<readonly Card[]> | null = null;

function rebuildOrderedCards(): void {
  CARDS.length = 0;
  for (const cat of CATEGORY_IDS) {
    const chunk = loadedShards.get(cat);
    if (chunk) CARDS.push(...chunk);
  }
}

export function isCatalogLoaded(): boolean {
  return loadedShards.size === CATEGORY_IDS.length;
}

export function getCard(id: string): Card | undefined {
  return CARDS_BY_ID.get(id);
}

/** Charge paresseusement un fragment de galerie (mémoïsé). */
export function loadCategoryShard(category: CategoryId): Promise<readonly Card[]> {
  const existing = loadedShards.get(category);
  if (existing) return Promise.resolve(existing);

  const inFlight = shardPromises.get(category);
  if (inFlight) return inFlight;

  const promise = SHARD_LOADERS[category]()
    .then((mod) => {
      const cards = mod.default.rows.map((row) => {
        const tuple = row as CompactCardRow;
        const existingFeatured = CARDS_BY_ID.get(tuple[0]);
        if (existingFeatured) return existingFeatured;
        const built = buildCardFromRow(tuple);
        CARDS_BY_ID.set(built.id, built);
        return built;
      });
      loadedShards.set(category, cards);
      rebuildOrderedCards();
      return cards;
    })
    .finally(() => {
      shardPromises.delete(category);
    });

  shardPromises.set(category, promise);
  return promise;
}

/** Charge uniquement les galeries correspondant aux identifiants fournis. */
export async function loadShardsForCardIds(cardIds: readonly string[]): Promise<void> {
  const categories = new Set<CategoryId>();
  for (const id of cardIds) {
    if (CARDS_BY_ID.has(id)) continue;
    const cat = categoryFromCardId(id);
    if (cat) categories.add(cat);
  }
  if (categories.size === 0) return;
  await Promise.all([...categories].map((cat) => loadCategoryShard(cat)));
}

/** Charge l'ensemble des 13 fragments du catalogue en parallèle (une seule fois). */
export function loadCatalog(): Promise<readonly Card[]> {
  if (isCatalogLoaded()) return Promise.resolve(CARDS);
  if (fullCatalogPromise) return fullCatalogPromise;

  fullCatalogPromise = Promise.all(CATEGORY_IDS.map((cat) => loadCategoryShard(cat)))
    .then(() => CARDS)
    .catch((err) => {
      fullCatalogPromise = null;
      throw err;
    });

  return fullCatalogPromise;
}

export {
  ALL_CASINO_UNIQUE_CARDS,
  CASINO_EXCLUSIVE_CARDS,
  CASINO_UNIQUE_TIERS,
  categoryFromCardId,
  isValidCardIdFormat,
  RARITY_TOTAL_COUNTS,
  SHOWCASE_CARDS,
  STARTER_DECK_COLLECTION,
  TIMELINE_CARDS,
  TOTAL_CARDS_COUNT,
  type CasinoUniqueTier,
};
