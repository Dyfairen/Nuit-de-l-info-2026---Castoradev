// Validation côté client (confort utilisateur). La politique de mot de passe doit aussi être
// activée côté Firebase (Authentication > Settings > Password policy) pour être réellement imposée.

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

export interface PasswordRule {
  id: string;
  label: string;
  test: (password: string) => boolean;
}

export const PASSWORD_RULES: PasswordRule[] = [
  { id: "length", label: `Au moins ${PASSWORD_MIN_LENGTH} caractères`, test: (p) => p.length >= PASSWORD_MIN_LENGTH },
  { id: "lower", label: "Une lettre minuscule", test: (p) => /\p{Ll}/u.test(p) },
  { id: "upper", label: "Une lettre majuscule", test: (p) => /\p{Lu}/u.test(p) },
  { id: "digit", label: "Un chiffre", test: (p) => /\d/.test(p) },
  { id: "special", label: "Un caractère spécial", test: (p) => /[^\p{L}\d]/u.test(p) },
];

export function validatePassword(password: string): string | null {
  if (password.length > PASSWORD_MAX_LENGTH) return `Le mot de passe doit contenir au plus ${PASSWORD_MAX_LENGTH} caractères.`;
  const failed = PASSWORD_RULES.filter((rule) => !rule.test(password));
  if (failed.length > 0) return "Le mot de passe ne respecte pas toutes les règles ci-dessous.";
  return null;
}

// Volontairement simple : la vraie vérification est faite par Firebase.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateEmail(email: string): string | null {
  const e = normalizeEmail(email);
  if (!e) return "L'adresse e-mail est obligatoire.";
  if (e.length > 254 || !EMAIL_PATTERN.test(e)) return "Adresse e-mail invalide.";
  return null;
}

/**
 * Empêche les redirections ouvertes : n'accepte qu'un chemin interne ("/collection"),
 * jamais une URL absolue ("https://…") ni protocole-relative ("//evil.com").
 */
export function safeRedirectPath(target: unknown, fallback = "/"): string {
  if (typeof target !== "string") return fallback;
  if (!target.startsWith("/") || target.startsWith("//") || target.startsWith("/\\")) return fallback;
  if (target.startsWith("/login") || target.startsWith("/inscription")) return fallback;
  return target;
}
