// Vraie aide de Henri quand il détecte qu'on est bloqué sur une page (cette fois, c'est utile !).

export interface PageHelp {
  /** Explication de la page, donnée quand on semble perdu. */
  stuck: string;
  /** Aide spécifique quand les messages d'erreur s'enchaînent. */
  errors?: string;
  /** Élément à montrer avec « Montre-moi » : valeur d'un attribut `data-henri-target`. */
  target?: string;
  /** Page de formulaire : y rester longtemps sans aboutir est aussi un signe de blocage. */
  dwellMs?: number;
}

export const PAGE_HELP: Record<string, PageHelp> = {
  "/": {
    stuck:
      "Tu ne sais pas par où commencer ? Crée un compte (ou connecte-toi), puis va au Gacha pour ouvrir ton premier booster de 5 cartes. Les cartes en double se défaussent contre des coins, et les coins se misent au Casino.",
  },
  "/gacha": {
    stuck:
      "Pour tirer des cartes : clique sur « Ouvrir le pack », puis sur le sachet pour le déchirer, et sur chaque carte pour la retourner. Tu as jusqu'à 10 tirages en réserve, et il en revient 1 toutes les 10 minutes (la jauge en haut indique le temps restant).",
    target: "gacha-pull",
  },
  "/casino": {
    stuck:
      "Déplace-toi avec ZQSD ou les flèches, ou utilise les boutons en haut (Machine à sous, Blackjack, Roulette) pour aller directement devant un jeu. Choisis ensuite une mise en coins et lance ! Plus de coins ? Défausse tes doublons dans ta Collection.",
    target: "casino-nav",
  },
  "/collection": {
    stuck:
      "Clique sur une carte pour ouvrir sa fiche : tu peux la défausser contre des coins, ou la jeter. La barre de recherche et les filtres (rareté, galerie, possédées, doublons) t'aident à retrouver une carte parmi les 15 000.",
    target: "collection-search",
  },
  "/login": {
    stuck:
      "Pour te connecter : ton e-mail et ton mot de passe, ou le bouton Google. Mot de passe perdu ? « Mot de passe oublié ? » t'envoie un lien de réinitialisation. Pas encore de compte ? Passe par « Créer un compte ».",
    errors:
      "Plusieurs erreurs d'affilée… Vérifie que l'e-mail est bien écrit et que la touche Verr. Maj est désactivée. Si tu ne te souviens plus du mot de passe, « Mot de passe oublié ? » t'envoie un lien pour le changer.",
    target: "login-forgot",
    dwellMs: 60_000,
  },
  "/inscription": {
    stuck:
      "Pour créer ton compte : un pseudo de 3 à 20 caractères (lettres, chiffres, - et _), ton e-mail, puis un mot de passe qui respecte les règles affichées en direct sous le champ. Pense à cocher la case de consentement tout en bas !",
    errors:
      "Le formulaire bloque ? Les messages en rouge indiquent le champ à corriger. Les causes les plus fréquentes : mot de passe trop faible, les deux mots de passe ne sont pas identiques, ou la case de consentement n'est pas cochée.",
    target: "signup-consent",
    dwellMs: 75_000,
  },
};

/** Phrases d'introduction selon le signal de blocage détecté. */
export const STUCK_INTROS = {
  idle: "Tu as l'air bloqué… je peux t'aider ?",
  dwell: "Ça fait un moment que tu es sur cette page. Un coup de patte ?",
  rage: "Ouh là, ça clique fort ! Respire, je t'explique.",
  errors: "Aïe, les erreurs s'enchaînent.",
  disabled: "Ce bouton est grisé pour l'instant.",
} as const;
