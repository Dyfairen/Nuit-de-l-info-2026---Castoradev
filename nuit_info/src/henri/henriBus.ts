// Henri le protogène : bus d'événements pour faire parler la mascotte depuis n'importe quelle page.
// Les pages appellent `henriSay(...)` ou `henriReactToCards(...)` ; le composant <Henri /> écoute
// et décide, selon le niveau d'intrusion choisi par le joueur, s'il affiche le message.

import type { RarityId } from "../data/rarities";
import type { Card } from "../data/types";
import { casinoAudio } from "../utils/casinoAudio";
import { cardInterestingFact, pickFact, RARITY_FACTS } from "./henriFacts";

/**
 * Expressions de Henri :
 * - hello  : il fait coucou (accueil, retour) ;
 * - happy  : content, une bonne carte (rare / épique) ;
 * - shock  : choqué, carte légendaire ou futur ;
 * - sad    : triste, aucune bonne carte (que des communes) ou défaite au casino ;
 * - blep   : neutre / rigolo (faits inutiles) ;
 * - peek   : caché, seules les oreilles dépassent.
 */
export type HenriMood = "hello" | "happy" | "shock" | "sad" | "blep" | "peek";

/** Nature du message, utilisée pour le filtrage selon le niveau d'intrusion. */
export type HenriKind = "reaction" | "page" | "idle";

export interface HenriMessage {
  mood: HenriMood;
  text: string;
  kind: HenriKind;
  /** Message important (légendaire…) : affiché même en mode « rare » et sans fermeture automatique. */
  priority?: boolean;
}

export const HENRI_EVENT = "castordevs:henri-say";

export function henriSay(message: HenriMessage): void {
  window.dispatchEvent(new CustomEvent<HenriMessage>(HENRI_EVENT, { detail: message }));
}

const RARITY_ORDER: RarityId[] = ["futur", "legendaire", "epique", "rare", "commune"];

const RARITY_MOOD: Record<RarityId, HenriMood> = {
  futur: "shock",
  legendaire: "shock",
  epique: "happy",
  rare: "happy",
  commune: "sad",
};

const RARITY_INTRO: Record<RarityId, string> = {
  futur: "WOUAAA une carte FUTUR !!!",
  legendaire: "OUAAA tu as tiré une carte LÉGENDAIRE !!!",
  epique: "Oh ! Une carte épique, trop bien !",
  rare: "Yay, une carte rare !",
  commune: "Oh… que des cartes communes. Snif.",
};

/** Probabilité qu'Henri donne un vrai fait intéressant au lieu d'un fait inutile. */
const INTERESTING_CHANCE = 0.3;

/**
 * Réagit à des cartes obtenues (gacha, casino) : Henri prend l'expression correspondant
 * à la meilleure rareté, commente avec un fait inutile (ou parfois un vrai fait intéressant
 * sur la carte), et joue une fanfare si une légendaire est tombée.
 */
export function henriReactToCards(cards: readonly Card[]): void {
  if (cards.length === 0) return;
  const best = RARITY_ORDER.find((r) => cards.some((c) => c.rarete === r)) ?? "commune";
  const bestCard = cards.find((c) => c.rarete === best);

  if (best === "legendaire") {
    casinoAudio.playLegendary();
  }

  const named = bestCard && best !== "commune" ? ` (« ${bestCard.nom} »)` : "";
  const comment =
    bestCard && Math.random() < INTERESTING_CHANCE ? cardInterestingFact(bestCard) : pickFact(RARITY_FACTS[best]);

  henriSay({
    kind: "reaction",
    mood: RARITY_MOOD[best],
    text: `${RARITY_INTRO[best]}${named} ${comment}`,
    priority: best === "legendaire" || best === "futur",
  });
}
