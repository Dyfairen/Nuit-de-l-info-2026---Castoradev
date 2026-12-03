// Niveaux de rareté : source unique pour la valeur de défausse et les taux de drop.

export const RARITIES = {
  commune: {
    label: "Commune",
    ordre: 1,
    valeurPointsDefausse: 5,
    tauxGacha: 0.6,
    couleur: "#9ca3af",
  },
  rare: {
    label: "Rare",
    ordre: 2,
    valeurPointsDefausse: 15,
    tauxGacha: 0.25,
    couleur: "#3b82f6",
  },
  epique: {
    label: "Épique",
    ordre: 3,
    valeurPointsDefausse: 40,
    tauxGacha: 0.1,
    couleur: "#a855f7",
  },
  legendaire: {
    label: "Légendaire",
    ordre: 4,
    valeurPointsDefausse: 100,
    tauxGacha: 0.04,
    couleur: "#f59e0b",
  },
  mythique: {
    label: "Mythique",
    ordre: 5,
    valeurPointsDefausse: 250,
    tauxGacha: 0.01,
    couleur: "#ef4444",
  },
} as const;

export type RarityId = keyof typeof RARITIES;

export const RARITY_IDS = Object.keys(RARITIES) as RarityId[];
