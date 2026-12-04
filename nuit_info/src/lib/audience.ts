// Mesure d'audience maison, anonyme et exemptée de consentement (lignes directrices CNIL, art. 82 loi
// Informatique et Libertés, conditions de l'exemption « mesure d'audience ») :
// - aucun cookie, aucun identifiant, aucune lecture ni écriture sur l'appareil du visiteur ;
// - seuls des compteurs agrégés par jour sont incrémentés dans Firestore : `audience/{AAAA-MM-JJ}` ;
// - ni adresse IP, ni navigateur, ni pseudo, ni uid ne sont enregistrés : impossible de suivre une personne ;
// - les compteurs sont publics (page /statistiques) et supprimés après 25 mois (champ `expireAt`, TTL Firestore) ;
// - le visiteur peut s'y opposer d'un clic (page /confidentialite) ; Global Privacy Control et
//   Do Not Track sont respectés automatiquement.
// Les règles Firestore (match /audience/{day}) n'autorisent que des incréments de +1 sur des clés connues.

import { doc, increment, setDoc, Timestamp } from "firebase/firestore";
import { AUDIENCE } from "../data/siteInfo";
import { db } from "./firebase";

/** Pages mesurées (toute autre URL est comptée dans « autre »). */
export const AUDIENCE_PAGES = {
  accueil: "Accueil",
  gacha: "Gacha",
  casino: "Casino 3D",
  collection: "Collection",
  connexion: "Connexion",
  inscription: "Inscription",
  mentions: "Mentions légales",
  confidentialite: "Confidentialité",
  statistiques: "Statistiques",
  autre: "Autres pages",
} as const;
export type AudiencePage = keyof typeof AUDIENCE_PAGES;

/** Réseaux des boutons de partage (clics comptés, sans rien savoir de qui partage). */
export const SHARE_NETWORKS = {
  x: "X (Twitter)",
  bluesky: "Bluesky",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  whatsapp: "WhatsApp",
  copie: "Lien copié",
  natif: "Partage du téléphone",
} as const;
export type ShareNetwork = keyof typeof SHARE_NETWORKS;

const PATH_TO_PAGE: Record<string, AudiencePage> = {
  "/": "accueil",
  "/gacha": "gacha",
  "/casino": "casino",
  "/collection": "collection",
  "/login": "connexion",
  "/inscription": "inscription",
  "/mentions-legales": "mentions",
  "/confidentialite": "confidentialite",
  "/statistiques": "statistiques",
};

export function pageFromPath(pathname: string): AudiencePage {
  return PATH_TO_PAGE[pathname.replace(/\/+$/, "") || "/"] ?? "autre";
}

// ——— Opposition (droit d'opposition à la mesure d'audience) ———

/** Seule donnée écrite sur l'appareil, et uniquement si le visiteur s'oppose : mémoriser son refus. */
const OPT_OUT_KEY = "castordevs:v1:audience-optout";
export const AUDIENCE_OPTOUT_EVENT = "castordevs:audience-optout";

/** Signal « ne pas me suivre » envoyé par le navigateur (Global Privacy Control ou Do Not Track). */
export function browserRefusesTracking(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string };
  return nav.globalPrivacyControl === true || nav.doNotTrack === "1" || nav.msDoNotTrack === "1";
}

/** Le refus est mémorisé 13 mois au plus (durée de vie maximale d'un traceur recommandée par la CNIL). */
const OPT_OUT_MAX_AGE_MS = 13 * 30.44 * 24 * 60 * 60 * 1000;

export function isAudienceOptedOut(): boolean {
  try {
    const stored = localStorage.getItem(OPT_OUT_KEY);
    if (stored !== null) {
      if (Date.now() - Number(stored) < OPT_OUT_MAX_AGE_MS) return true;
      localStorage.removeItem(OPT_OUT_KEY); // refus expiré (ou format inconnu) : on l'efface
    }
  } catch {
    // stockage indisponible : on mesure (aucune donnée personnelle n'est envoyée)
  }
  return browserRefusesTracking();
}

export function setAudienceOptOut(optOut: boolean): void {
  try {
    if (optOut) localStorage.setItem(OPT_OUT_KEY, String(Date.now()));
    else localStorage.removeItem(OPT_OUT_KEY);
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(AUDIENCE_OPTOUT_EVENT));
}

// ——— Envoi des compteurs ———

/** Jour UTC au format AAAA-MM-JJ (identifiant du document). */
export function audienceDay(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/** Date d'expiration déterministe du document du jour (même valeur à chaque écriture). */
function expireAtFor(day: string): Timestamp {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + AUDIENCE.retentionMonths);
  return Timestamp.fromDate(d);
}

/** Une « visite » = un chargement du site (mémoire vive uniquement, rien n'est stocké). */
let visitCounted = false;

async function bump(fields: string[]): Promise<void> {
  if (!db || isAudienceOptedOut()) return;
  const day = audienceDay();
  const payload: Record<string, unknown> = { day, expireAt: expireAtFor(day) };
  for (const field of fields) payload[field] = increment(1);
  try {
    await setDoc(doc(db, AUDIENCE.collection, day), payload, { merge: true });
  } catch {
    // La mesure d'audience ne doit jamais gêner la navigation.
  }
}

/** Compte l'affichage d'une page (appelé à chaque changement de route). */
let lastView = { path: "", at: 0 };

export function trackPageView(pathname: string): void {
  // Même page signalée deux fois de suite en moins d'une seconde (double effet du StrictMode React) : une seule vue.
  const now = Date.now();
  if (lastView.path === pathname && now - lastView.at < 1000) return;
  lastView = { path: pathname, at: now };
  const fields = ["total", `v_${pageFromPath(pathname)}`];
  if (!visitCounted) {
    visitCounted = true;
    fields.push("visites");
  }
  void bump(fields);
}

/** Compte un clic sur un bouton de partage. */
export function trackShare(network: ShareNetwork): void {
  void bump([`s_${network}`]);
}

/** Clés de compteurs autorisées (doivent correspondre à firestore.rules, fonction audienceCounterKeys). */
export const AUDIENCE_COUNTER_KEYS = [
  "total",
  "visites",
  ...Object.keys(AUDIENCE_PAGES).map((p) => `v_${p}`),
  ...Object.keys(SHARE_NETWORKS).map((n) => `s_${n}`),
];

export interface AudienceDay {
  day: string;
  total: number;
  visites: number;
  pages: Record<AudiencePage, number>;
  shares: Record<ShareNetwork, number>;
}

export function parseAudienceDoc(data: Record<string, unknown>): AudienceDay {
  const num = (k: string) => (typeof data[k] === "number" ? (data[k] as number) : 0);
  const pages = Object.fromEntries(Object.keys(AUDIENCE_PAGES).map((p) => [p, num(`v_${p}`)])) as Record<
    AudiencePage,
    number
  >;
  const shares = Object.fromEntries(Object.keys(SHARE_NETWORKS).map((n) => [n, num(`s_${n}`)])) as Record<
    ShareNetwork,
    number
  >;
  return { day: String(data.day ?? ""), total: num("total"), visites: num("visites"), pages, shares };
}
