// Gestion des jetons de connexion et communication sécurisée avec le backend.
//
// - Le SDK Firebase renouvelle seul l'ID token (validité 1 h) grâce au refresh token.
// - authFetch() joint le jeton en en-tête `Authorization: Bearer …` (jamais dans l'URL ni un cookie),
//   uniquement vers notre propre origine ou l'API déclarée dans VITE_API_URL, et uniquement en HTTPS.
// - Côté serveur, le jeton DOIT être vérifié avec le SDK Admin :
//     admin.auth().verifyIdToken(token, true)   // true = vérifie aussi la révocation
//   et le jeton App Check avec admin.appCheck().verifyToken(header).

import { requireAuth, getAppCheckToken } from "../lib/firebase";

/** Durée maximale d'une session avant de redemander le mot de passe. */
export const MAX_SESSION_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export class AuthRequiredError extends Error {
  constructor() {
    super("Vous devez être connecté pour effectuer cette action.");
    this.name = "AuthRequiredError";
  }
}

function allowedOrigins(): Set<string> {
  const origins = new Set([window.location.origin]);
  const api = import.meta.env.VITE_API_URL;
  if (api) {
    try {
      origins.add(new URL(api).origin);
    } catch {
      // URL invalide : ignorée, seule l'origine du site reste autorisée.
    }
  }
  return origins;
}

function isLocalHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

/** Résout une URL d'API et refuse toute destination qui pourrait exfiltrer le jeton. */
function resolveApiUrl(input: string): URL {
  const base = import.meta.env.VITE_API_URL || window.location.origin;
  const url = new URL(input, base);
  if (!allowedOrigins().has(url.origin)) {
    throw new Error(`Origine non autorisée pour un appel authentifié : ${url.origin}`);
  }
  if (url.protocol !== "https:" && !isLocalHost(url.hostname)) {
    throw new Error("Les appels authentifiés exigent HTTPS.");
  }
  return url;
}

/** ID token courant (rafraîchi automatiquement s'il expire dans moins de 5 min). */
export async function getIdToken(forceRefresh = false): Promise<string> {
  const user = requireAuth().currentUser;
  if (!user) throw new AuthRequiredError();
  return user.getIdToken(forceRefresh);
}

/**
 * fetch() authentifié vers notre API. En cas de 401, force un renouvellement du jeton
 * et réessaie une seule fois (jeton expiré entre-temps).
 */
export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const url = resolveApiUrl(input);

  const send = async (forceRefresh: boolean) => {
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${await getIdToken(forceRefresh)}`);
    const appCheckToken = await getAppCheckToken();
    if (appCheckToken) headers.set("X-Firebase-AppCheck", appCheckToken);
    if (init.body && !headers.has("Content-Type") && typeof init.body === "string") {
      headers.set("Content-Type", "application/json");
    }
    return fetch(url, {
      ...init,
      headers,
      credentials: "omit", // pas de cookies : le jeton Bearer suffit (pas de CSRF possible)
      referrerPolicy: "strict-origin-when-cross-origin",
      cache: "no-store",
    });
  };

  const response = await send(false);
  if (response.status !== 401) return response;
  return send(true);
}
