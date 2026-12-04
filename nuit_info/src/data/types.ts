// Modèle de données du catalogue de cartes « Musée des réussites de l'Humanité » (Wikimaster).

import type { RarityId } from "./rarities";

export const CATEGORIES = {
  ecologie: "Écologie & Climat",
  europe: "Europe & Géopolitique",
  defense: "Défense & Sécurité civile",
  sante: "Santé & Médecine",
  numerique: "Numérique & IA",
  espace: "Espace",
  energie: "Énergie",
  mobilite: "Mobilité & Transports",
  alimentation: "Alimentation & Agriculture",
  societe: "Société, Culture & Inclusion",
  science: "Sciences fondamentales",
  inventeurs: "Le Grenier des Inventeurs",
  hasards: "Hasards heureux & aventures humaines",
} as const;

export type CategoryId = keyof typeof CATEGORIES;

export type CardStatus = "reel" | "imagine" | "annonce";
export type CardAvailability = "pull" | "casino";

/** Statistiques de jeu affichées sur la carte (0–100). */
export interface CardStats {
  impact: number;
  innovation: number;
  portee: number;
}

export type CasinoGameId = "slot" | "blackjack" | "roulette";

/** Définition d'une carte issue du référentiel Wikimaster. */
export interface CardDefinition {
  /** Identifiant stable Wikimaster (ex. "N1-ECO-0001") : sert de clé dans les collections sauvegardées. */
  id: string;
  nom: string;
  description: string;
  /** Année ou période, ex. "2007". */
  annee: string;
  categorie: CategoryId;
  rarete: RarityId;
  /** Emoji de la famille utilisé en repli visuel. */
  illustration: string;
  /** Photo réelle issue de Wikimaster (Wikimedia Commons). */
  imageUrl?: string;
  /** Pays ou organisation d'origine. */
  origine?: string;
  /** Statut Wikimaster (réel, imaginé, annoncé). */
  statut?: CardStatus;
  /** Canal d'obtention Wikimaster (pull ou casino). */
  disponible?: CardAvailability;
  statistiques: CardStats;
  /** true = événement imaginé / prospectif (statut "imaginé" ou postérieur à 2026). */
  prospective?: boolean;
  /** Identifiant du mini-jeu du casino si cette carte est une récompense phare exclusive. */
  casinoExclusive?: CasinoGameId;
}

/** Carte complète, avec les valeurs dérivées de la rareté. */
export interface Card extends CardDefinition {
  valeurPointsDefausse: number;
}
