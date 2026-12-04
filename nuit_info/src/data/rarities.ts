// Niveaux de rareté : source unique pour la valeur de défausse et les taux de drop.

export const RARITIES = {
  futur: {
    label: "Futuriste",
    ordre: 1,
    valeurCoinsDefausse: 5,
    tauxGacha: 0.6,
    couleur: "#ef4444",
  },
  commune: {
    label: "Commune",
    ordre: 2,
    valeurCoinsDefausse: 10,
    tauxGacha: 0.25,
    couleur: "#22c55e",
  },
  rare: {
    label: "Rare",
    ordre: 3,
    valeurCoinsDefausse: 15,
    tauxGacha: 0.1,
    couleur: "#3b82f6",
  },
  epique: {
    label: "Épique",
    ordre: 4,
    valeurCoinsDefausse: 30,
    tauxGacha: 0.04,
    couleur: "#a855f7",
  },
  legendaire: {
    label: "Légendaire",
    ordre: 5,
    valeurCoinsDefausse: 60,
    tauxGacha: 0.01,
    couleur: "#f59e0b",
  },
} as const;

export type RarityId = keyof typeof RARITIES;

export const RARITY_IDS = Object.keys(RARITIES) as RarityId[];
