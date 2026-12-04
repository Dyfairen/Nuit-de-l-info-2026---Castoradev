// Boutons de partage sans traceur : de simples liens vers les pages de partage des réseaux.
// Aucun script, widget, iframe ou pixel des réseaux sociaux n'est chargé ; le réseau ne reçoit
// rien tant que le visiteur ne clique pas (exempté de consentement, recommandation CNIL).
// Seul un compteur anonyme « +1 partage vers X » est incrémenté au clic (voir src/lib/audience.ts).

import { useState, type ReactNode } from "react";
import { trackShare, type ShareNetwork } from "../lib/audience";
import { siteUrl } from "../data/siteInfo";

interface ShareButtonsProps {
  /** Texte proposé avec le lien. */
  text?: string;
  /** Chemin à partager (par défaut : la racine du site). */
  path?: string;
  title?: string;
  className?: string;
  compact?: boolean;
}

interface NetworkLink {
  id: Exclude<ShareNetwork, "copie" | "natif">;
  label: string;
  href: (url: string, text: string) => string;
  icon: ReactNode;
}

const e = encodeURIComponent;

const svg = (d: string) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
    <path d={d} />
  </svg>
);

const NETWORKS: NetworkLink[] = [
  {
    id: "x",
    label: "X",
    href: (url, text) => `https://twitter.com/intent/tweet?text=${e(text)}&url=${e(url)}`,
    icon: svg("M18.9 2H22l-7.2 8.2L23.3 22h-6.6l-5.2-6.8L5.5 22H2.4l7.7-8.8L2 2h6.8l4.7 6.2L18.9 2Zm-1.1 18h1.7L7.3 3.9H5.5L17.8 20Z"),
  },
  {
    id: "bluesky",
    label: "Bluesky",
    href: (url, text) => `https://bsky.app/intent/compose?text=${e(`${text} ${url}`)}`,
    icon: svg("M5.2 3.4C7.9 5.4 10.8 9.5 12 11.8c1.2-2.3 4.1-6.4 6.8-8.4 2-1.4 5.2-2.6 5.2 1 0 .7-.4 6.1-.7 7-.9 3.1-4.1 3.9-7 3.4 5 .9 6.3 3.7 3.5 6.5-5.2 5.3-7.4-1.3-8-3l-.1-.3-.1.3c-.6 1.7-2.8 8.3-8 3-2.8-2.8-1.5-5.6 3.5-6.5-2.9.5-6.1-.3-7-3.4C.4 10.5 0 5.1 0 4.4 0 .8 3.2 2 5.2 3.4Z"),
  },
  {
    id: "linkedin",
    label: "LinkedIn",
    href: (url) => `https://www.linkedin.com/sharing/share-offsite/?url=${e(url)}`,
    icon: svg("M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.5h4V21H3V9.5Zm6.5 0h3.8v1.6h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.2c0-1.2 0-2.9-1.8-2.9s-2 1.4-2 2.8V21h-4V9.5Z"),
  },
  {
    id: "facebook",
    label: "Facebook",
    href: (url) => `https://www.facebook.com/sharer/sharer.php?u=${e(url)}`,
    icon: svg("M14 8.5V6.6c0-.9.6-1.1 1-1.1h2.6V1.6L14 1.5c-4 0-4.9 3-4.9 4.9v2.1H6.8v4h2.3V22.5H14V12.5h3.3l.5-4H14Z"),
  },
  {
    id: "whatsapp",
    label: "WhatsApp",
    href: (url, text) => `https://wa.me/?text=${e(`${text} ${url}`)}`,
    icon: svg("M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.8 14.1c-.2.7-1.4 1.3-2 1.4-.5.1-1.2.1-1.9-.1-.4-.1-1-.3-1.7-.6-3-1.3-4.9-4.3-5.1-4.5-.1-.2-1.2-1.6-1.2-3.1s.8-2.2 1-2.5c.3-.3.6-.4.8-.4h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.3 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.6 2.1 1.1 1 2.1 1.3 2.4 1.4.3.2.5.1.6-.1l.9-1.1c.2-.3.4-.2.6-.1l2 1c.3.1.5.2.5.3.1.1.1.7-.1 1.4Z"),
  },
];

export default function ShareButtons({
  text = "Viens collectionner les réussites de l'Humanité au Musée des castordevs !",
  path = "/",
  title = "Partager le musée",
  className = "",
  compact = false,
}: ShareButtonsProps) {
  const [copied, setCopied] = useState(false);
  const url = `${siteUrl()}${path}`;
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      trackShare("copie");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copiez ce lien :", url);
    }
  };

  const handleNative = async () => {
    try {
      await navigator.share({ title: "Musée des réussites de l'Humanité", text, url });
      trackShare("natif");
    } catch {
      // partage annulé
    }
  };

  const btn = `tw:inline-flex tw:items-center tw:gap-1.5 tw:rounded-lg tw:border tw:border-[var(--color-museum-border)] tw:bg-white/5 tw:text-xs tw:font-semibold tw:text-[var(--color-museum-text)] tw:no-underline tw:transition-colors tw:hover:bg-white/10 tw:hover:text-white ${
    compact ? "tw:min-h-9 tw:px-2.5 tw:py-1.5" : "tw:min-h-10 tw:px-3 tw:py-2"
  }`;

  return (
    <div className={className}>
      {title && (
        <p className="tw:m-0 tw:mb-2 tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-accent-light)]">
          {title}
        </p>
      )}
      <ul className="tw:m-0 tw:flex tw:list-none tw:flex-wrap tw:gap-2 tw:p-0">
        {NETWORKS.map((n) => (
          <li key={n.id}>
            <a
              href={n.href(url, text)}
              target="_blank"
              rel="noopener noreferrer nofollow"
              referrerPolicy="no-referrer"
              onClick={() => trackShare(n.id)}
              className={btn}
              aria-label={`Partager sur ${n.label} (nouvel onglet)`}
            >
              {n.icon}
              {!compact && <span>{n.label}</span>}
            </a>
          </li>
        ))}
        <li>
          <button type="button" onClick={handleCopy} className={btn} aria-label="Copier le lien du site">
            <span aria-hidden="true">🔗</span>
            {!compact && <span>{copied ? "Lien copié !" : "Copier le lien"}</span>}
          </button>
        </li>
        {canNativeShare && (
          <li>
            <button type="button" onClick={handleNative} className={btn} aria-label="Partager avec une application">
              <span aria-hidden="true">📤</span>
              {!compact && <span>Autre…</span>}
            </button>
          </li>
        )}
      </ul>
      <p className="tw:sr-only" aria-live="polite">
        {copied ? "Lien copié dans le presse-papiers." : ""}
      </p>
    </div>
  );
}
