// Modèle de données du catalogue de cartes « Musée des réussites de l'Humanité ».

import type { RarityId } from "./rarities";

export const CATEGORIES = {
  science: "Science",
  espace: "Espace",
  sante: "Santé",
  numerique: "Numérique",
  environnement: "Environnement",
  societe: "Société",
  exploit: "Exploit humain",
} as const;

export type CategoryId = keyof typeof CATEGORIES;

/** Statistiques de jeu affichées sur la carte (0–100). */
export interface CardStats {
  impact: number;
  innovation: number;
  portee: number;
}

export type CasinoGameId = "slot" | "blackjack" | "roulette";

/** Définition d'une carte telle qu'écrite dans le catalogue. */
export interface CardDefinition {
  /** Slug stable : sert de clé dans les collections sauvegardées, ne jamais le renommer. */
  id: string;
  nom: string;
  description: string;
  /** Année ou période, ex. "2012" ou "2006–2010". */
  annee: string;
  categorie: CategoryId;
  rarete: RarityId;
  /** Emoji provisoire en attendant les vraies illustrations. */
  illustration: string;
  statistiques: CardStats;
  /** true = événement postérieur à décembre 2026, donc fictif / prospectif. */
  prospective?: boolean;
  /** Identifiant du mini-jeu du casino si cette carte est une récompense unique exclusive. */
  casinoExclusive?: CasinoGameId;
}

/** Carte complète, avec les valeurs dérivées de la rareté. */
export interface Card extends CardDefinition {
  valeurPointsDefausse: number;
}
