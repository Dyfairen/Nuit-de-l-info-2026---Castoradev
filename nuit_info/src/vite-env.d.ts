/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  readonly VITE_FIREBASE_APPCHECK_SITE_KEY?: string;
  readonly VITE_FIREBASE_AUTH_EMULATOR_URL?: string;
  /** Origine de l'API backend autorisée à recevoir le jeton (ex. https://api.exemple.fr). */
  readonly VITE_API_URL?: string;
  readonly VITE_FIREBASE_FIRESTORE_EMULATOR_HOST?: string;
  /** URL publique de production du site (boutons de partage, mentions légales). */
  readonly VITE_SITE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
