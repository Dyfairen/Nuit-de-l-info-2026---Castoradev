// Initialisation Firebase (Auth + Firestore + App Check optionnel).
// La configuration vient des variables d'environnement VITE_FIREBASE_* (voir .env.example).
// Ces valeurs sont publiques par nature (elles identifient le projet, ne donnent aucun droit) :
// la sécurité repose sur les règles Firebase, la restriction de la clé API par domaine et App Check.

import { initializeApp, type FirebaseApp } from "firebase/app";
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  connectAuthEmulator,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from "firebase/firestore";
import { getToken, initializeAppCheck, ReCaptchaV3Provider, type AppCheck } from "firebase/app-check";

const env = import.meta.env;

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId,
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let appCheck: AppCheck | null = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);

  // App Check : prouve que les requêtes viennent bien de notre site (anti-bots / abus de l'API).
  const appCheckKey = env.VITE_FIREBASE_APPCHECK_SITE_KEY;
  if (appCheckKey) {
    appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(appCheckKey),
      isTokenAutoRefreshEnabled: true,
    });
  }

  // Les jetons (ID token 1 h + refresh token) sont gérés par le SDK et stockés en IndexedDB,
  // jamais manipulés à la main dans localStorage.
  auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  auth.languageCode = "fr";

  db = getFirestore(app);

  const emulatorUrl = env.VITE_FIREBASE_AUTH_EMULATOR_URL;
  if (env.DEV && emulatorUrl) {
    connectAuthEmulator(auth, emulatorUrl, { disableWarnings: true });
  }

  const firestoreEmulator = env.VITE_FIREBASE_FIRESTORE_EMULATOR_HOST;
  if (env.DEV && firestoreEmulator) {
    const [host, rawPort] = firestoreEmulator.split(":");
    const port = Number(rawPort) || 8080;
    if (host) {
      connectFirestoreEmulator(db, host, port);
    }
  }
}

export { auth, db };

/** Noms des collections Firestore utilisées par l'application. */
export const FIRESTORE_COLLECTIONS = {
  users: "users",
  cards: "cards",
  collections: "collections",
} as const;

/** Renvoie l'instance Auth ou lève une erreur explicite si Firebase n'est pas configuré. */
export function requireAuth(): Auth {
  if (!auth) {
    throw new Error("L'authentification n'est pas configurée (variables VITE_FIREBASE_* manquantes).");
  }
  return auth;
}

/** Renvoie l'instance Firestore ou lève une erreur explicite si Firebase n'est pas configuré. */
export function requireDb(): Firestore {
  if (!db) {
    throw new Error("La base de données Firestore n'est pas configurée (variables VITE_FIREBASE_* manquantes).");
  }
  return db;
}

/** Jeton App Check à joindre aux appels de notre API (null si App Check est désactivé). */
export async function getAppCheckToken(): Promise<string | null> {
  if (!appCheck) return null;
  try {
    const { token } = await getToken(appCheck, false);
    return token;
  } catch {
    return null;
  }
}
