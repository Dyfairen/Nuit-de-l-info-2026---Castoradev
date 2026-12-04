// Les « informations » de Henri : 100 % vraies, 0 % utiles… sauf de temps en temps,
// où il donne une vraie explication intéressante.

import { RARITIES, RARITY_IDS, type RarityId } from "../data/rarities";
import type { Card } from "../data/types";

export function pickFact(list: readonly string[]): string {
  return list[Math.floor(Math.random() * list.length)];
}

export const RARITY_FACTS: Record<RarityId, readonly string[]> = {
  legendaire: [
    "Savais-tu que les cartes légendaires sont… légendaires ? Incroyable mais vrai.",
    "Petit fait : une carte légendaire est plus légendaire qu'une carte qui n'est pas légendaire.",
    "Les cartes légendaires sont dorées. Le doré, c'est la couleur des cartes légendaires. Tout se tient.",
    "Statistiquement, tu viens de tirer une carte. Une carte légendaire, même.",
    "Une légende raconte que les cartes légendaires font partie des légendes.",
  ],
  futur: [
    "Savais-tu que les cartes Futur parlent du futur ? Le futur, c'est après maintenant.",
    "Cette carte vient du futur. Comme toutes les secondes qui arrivent, en fait.",
    "Les cartes Futur sont rouges. Rouge comme… une carte Futur.",
  ],
  epique: [
    "Savais-tu que les cartes épiques sont épiques ? Je vérifie tous les jours, c'est toujours le cas.",
    "Les cartes épiques sont violettes. Le violet, c'est du bleu qui a rencontré du rouge.",
    "Épique s'écrit avec un É. Tu peux le vérifier sur la carte.",
  ],
  rare: [
    "Savais-tu que les cartes rares sont plus rares que les cartes communes ? C'est pour ça qu'on les appelle rares.",
    "Les cartes rares sont bleues. Le ciel aussi, parfois. Coïncidence ?",
    "Une carte rare, c'est une carte. Mais rare.",
  ],
  commune: [
    "Savais-tu que les cartes communes sont communes ? Elles portent bien leur nom.",
    "Les cartes communes sont vertes. L'herbe aussi. Je ne dis pas que c'est lié, je dis juste.",
    "Une carte commune, c'est une carte. Une carte tout à fait commune.",
  ],
};

/** Faits inutiles affichés au hasard pendant la navigation. */
export const IDLE_FACTS: readonly string[] = [
  "Savais-tu qu'une carte a quatre coins ? Et qu'un coin permet de jouer au casino ? Le monde est bien fait.",
  "Le bouton pour tirer des cartes sert à tirer des cartes.",
  "Si tu lis ceci, c'est que tu sais lire. Bravo !",
  "Une minute dure 60 secondes. Pendant ce temps, tes tirages se rechargent. Un peu.",
  "Un tirage de 5 cartes contient 5 cartes. J'ai compté.",
  "La molette de ta souris sert à faire défiler. Tu le savais sûrement déjà.",
  "Je suis un protogène. Les protogènes sont des protogènes.",
  "Fun fact : 2026 vient après 2025.",
  "Le casino contient des machines de casino.",
  "Ma visière est noire parce qu'elle n'est pas d'une autre couleur.",
  "Astuce : pour cliquer sur un bouton, il faut cliquer sur le bouton.",
  "Les doublons, c'est quand tu as deux fois la même carte. Deux fois.",
];

/** Messages contextuels quand on arrive sur une page. */
export const PAGE_FACTS: Record<string, readonly string[]> = {
  "/": [
    "Hewo ! Je suis Henri, ton assistant. Je suis là pour t'aider (enfin, je suis là).",
    "Ceci est la page d'accueil. On l'appelle comme ça parce qu'elle t'accueille.",
  ],
  "/gacha": [
    "Ici on tire des cartes. Le mot « gacha » contient 5 lettres, comme un tirage contient 5 cartes. Coïncidence ? Oui.",
    "Conseil de pro : pour obtenir une carte légendaire, il faut tirer une carte légendaire.",
  ],
  "/casino": [
    "Bienvenue au casino ! Les machines à sous ont des rouleaux. Les rouleaux, ça roule.",
    "Au casino, quand on gagne, on gagne. Et quand on perd, on perd. Voilà.",
  ],
  "/collection": [
    "Ta collection contient toutes les cartes de ta collection.",
    "Savais-tu que vendre une carte te donne des coins ? Et que garder une carte te donne… la carte ?",
  ],
  "/login": ["Pour te connecter, il faut se connecter. Je reste à côté si besoin."],
  "/inscription": ["Créer un compte permet d'avoir un compte. Logique implacable."],
  "/mentions-legales": ["Les mentions légales mentionnent des choses légales. Passionnant, non ?"],
};

export const CASINO_LOSE_FACTS: readonly string[] = [
  "Perdu ! Savais-tu que perdre, c'est le contraire de gagner ?",
  "Aucun alignement. Les rouleaux ont décidé de ne pas être alignés. C'est leur droit.",
  "Pas de chance. La chance, c'est quand on en a.",
];

// ——— Vrais faits intéressants (oui, ça arrive) ———

function formatPercent(value: number): string {
  return `${(value * 100).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %`;
}

/** Faits calculés à partir des vraies probabilités du jeu (toujours à jour avec rarities.ts). */
function probabilityFacts(): string[] {
  const total = RARITY_IDS.reduce((sum, id) => sum + RARITIES[id].tauxGacha, 0);
  return RARITY_IDS.map((id) => {
    const p = RARITIES[id].tauxGacha / total;
    const atLeastOneIn5 = 1 - (1 - p) ** 5;
    const expected = Math.round(1 / p);
    return `Vrai calcul : une carte ${RARITIES[id].label} a ${formatPercent(p)} de chances de sortir. Dans un tirage de 5 cartes, ça fait ${formatPercent(atLeastOneIn5)} d'en avoir au moins une, et il faut en moyenne ${expected} cartes pour en voir une.`;
  });
}

const GENERAL_INTERESTING_FACTS: readonly string[] = [
  "Vrai fait : le mot « gacha » vient des « gachapon », les distributeurs japonais de jouets en capsule. « Gacha » imite le bruit de la manivelle, « pon » celui de la capsule qui tombe.",
  "Vrai fait : Clippy, le trombone assistant de Microsoft Office, est apparu dans Office 97. Il était si envahissant qu'il a été désactivé par défaut dans Office XP en 2001. Moi, je suis réglable !",
  "Vrai fait : la machine à sous s'appelle « bandit manchot » parce qu'elle n'a qu'un bras (le levier)… et qu'elle vide les poches.",
  "Vrai fait : la Nuit de l'Info est un défi national où des étudiants codent toute une nuit, du coucher au lever du soleil, depuis 2007.",
  "Vrai fait : la fanfare que tu entends sur une carte légendaire n'est pas un fichier audio. Elle est synthétisée en direct par ton navigateur (Web Audio API) : zéro téléchargement, c'est plus sobre.",
  "Vrai fait : un tirage aléatoire n'a pas de mémoire. Après 10 communes, ta prochaine carte n'a pas plus de chances d'être légendaire. C'est le « sophisme du joueur ».",
  "Vrai fait : les protogènes sont une espèce de fiction à visière lumineuse, imaginée par l'artiste Malice-risu. Ma visière affiche mes émotions, comme un écran LED.",
];

/** Un vrai fait intéressant, général ou sur les probabilités du jeu. */
export function pickInterestingFact(): string {
  return pickFact([...GENERAL_INTERESTING_FACTS, ...probabilityFacts()]);
}

/** Vraie explication sur une carte précise, tirée de sa fiche. */
export function cardInterestingFact(card: Card): string {
  const origine = card.origine ? `, ${card.origine}` : "";
  return `Et pour une fois, un vrai fait intéressant : « ${card.nom} » (${card.annee}${origine}). ${card.description}`;
}

// ——— Henri survolté (insupportable, par choix) ———

export const SURVOLTE_FACTS: readonly string[] = [
  "Il semble que tu essaies de collectionner des cartes. Veux-tu de l'aide ?",
  "Il semble que tu lises cette page. Veux-tu que je la lise avec toi ?",
  "Tu n'as rien fait depuis quelques secondes. Tout va bien ? Veux-tu de l'aide ?",
  "Je suis toujours là ! Au cas où. On ne sait jamais.",
  "Astuce : tu peux me régler avec la roue crantée ⚙️. Mais tu ne vas pas faire ça, hein ?",
  "Il semble que tu essaies de m'ignorer. Veux-tu de l'aide pour m'ignorer ?",
];

export function survolteClickMessage(label: string): string {
  return `On dirait que tu essaies de cliquer sur « ${label} ». Veux-tu de l'aide pour cliquer ?`;
}

export const SURVOLTE_TYPING_MESSAGE = "Il semble que tu écrives une lettre. Veux-tu de l'aide ?";

export const SURVOLTE_CLOSE_REFUSALS: readonly string[] = [
  "Tu es sûr de vouloir que je parte ? Je peux encore t'aider !",
  "Attends ! J'ai encore un fait inutile pour toi !",
  "Bon… d'accord. Mais je reviens vite.",
];
