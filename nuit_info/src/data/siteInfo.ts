// Informations légales du site, en un seul endroit : mentions légales, politique de confidentialité,
// page de statistiques et dossier PDF (scripts/generate-conformite-pdf.py) les lisent toutes ici.
//
// ⚠️ Les valeurs qui commencent par « À COMPLÉTER » doivent être remplacées avant la mise en ligne :
// elles sont affichées surlignées sur le site pour qu'on ne les oublie pas.

/** Marqueur des informations encore manquantes (affichées en surbrillance par <Fill />). */
export const TODO_PREFIX = "À COMPLÉTER";

export const SITE = {
  name: "Musée des réussites de l'Humanité",
  brand: "Owl Ways Thinking",
  /** URL publique de production (surchargée par VITE_SITE_URL au build). */
  url:
    (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/+$/, "") ||
    "https://dyfairen.github.io/Nuit-de-l-info-2026---Castoradev",
  repoUrl: "https://github.com/Dyfairen/Nuit-de-l-info-2026---Castoradev",
  lastUpdate: "4 décembre 2026",
  /**
   * Fermeture prévue du prototype : les comptes encore présents seront alors supprimés.
   * (Proposition de l'équipe, à ajuster si le site reste en ligne plus longtemps.)
   */
  closingDate: "31 décembre 2027",
} as const;

/** URL à partager : l'URL de production si elle est connue, sinon l'origine courante. */
export function siteUrl(): string {
  if (SITE.url) return SITE.url;
  if (typeof window === "undefined") return "";
  const basePath = import.meta.env.BASE_URL.replace(/\/+$/, "");
  return `${window.location.origin}${basePath}`;
}

export const PUBLISHER = {
  /** Éditeur : équipe étudiante, non professionnelle, sans structure juridique. */
  name: "Équipe « Les castordevs » (projet étudiant, Nuit de l'Info 2026)",
  status: "Éditeur non professionnel : équipe d'étudiants bénévoles, sans personnalité morale ni activité commerciale.",
  members: "Grimaud Charles, Mercat Gautier, Dubois Ryann, Nguyen Anh Quan",
  school: "ENSIBS",
  /** Directeur ou directrice de la publication (personne physique, art. 6-III LCEN). */
  publicationDirector: "Charles Grimaud",
  contactEmail: "grimaud.e2505193@etud.univ-ubs.fr",
} as const;

/** Hébergeur du site (serveur web qui sert les pages). */
export const WEB_HOST = {
  name: "GitHub, Inc. (GitHub Pages)",
  address: "88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis",
  phone: "+1 877-448-4820",
  privacyUrl: "https://docs.github.com/fr/site-policy/privacy-policies/github-general-privacy-statement",
  transfers:
    "Transferts vers les États-Unis encadrés par le Data Privacy Framework UE–États-Unis et les clauses contractuelles types de la Commission européenne.",
  logsRetention:
    "Selon la politique de conservation de GitHub Pages (journaux HTTP : adresse IP, date, page demandée, navigateur) — et 12 mois maximum en mode auto-hébergé Docker",
} as const;

/** Prestataire de la base de données et de l'authentification (sous-traitant RGPD). */
export const DATA_PROCESSOR = {
  name: "Google Ireland Limited (Firebase Authentication et Cloud Firestore)",
  address: "Gordon House, Barrow Street, Dublin 4, Irlande",
  phone: "+353 1 543 1000",
  parent: "Google LLC, 1600 Amphitheatre Parkway, Mountain View, CA 94043, États-Unis",
  region:
    (import.meta.env.VITE_FIREBASE_REGION as string | undefined)?.trim() ||
    "Définie par le projet Firebase cible (Google Cloud, configurable via VITE_FIREBASE_REGION)",
  transfers:
    "Transferts éventuels vers les États-Unis encadrés par le Data Privacy Framework UE–États-Unis (décision d'adéquation du 10 juillet 2023) et par les clauses contractuelles types de la Commission européenne.",
  terms: "https://firebase.google.com/terms/data-processing-terms",
} as const;

/** Mesure d'audience maison : paramètres affichés dans la politique et vérifiés dans les règles Firestore. */
export const AUDIENCE = {
  collection: "audience",
  /** Durée de conservation des compteurs journaliers (CNIL : 25 mois maximum pour les données d'audience). */
  retentionMonths: 25,
} as const;

/** CNIL, pour les réclamations. */
export const CNIL = {
  name: "Commission nationale de l'informatique et des libertés (CNIL)",
  address: "3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07",
  url: "https://www.cnil.fr/fr/plaintes",
} as const;

export function isTodo(value: string): boolean {
  return value.startsWith(TODO_PREFIX);
}
