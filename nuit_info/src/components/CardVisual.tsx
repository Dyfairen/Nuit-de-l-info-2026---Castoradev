import { useState } from "react";
import type { Card } from "../data/types";

interface CardVisualProps {
  card: Card;
  imgClassName?: string;
  emojiClassName?: string;
}

/**
 * Affiche la photo réelle Wikimaster en lazy-loading avec repli automatique sur l'emoji de famille.
 */
export default function CardVisual({
  card,
  imgClassName = "tw:h-full tw:w-full tw:object-cover",
  emojiClassName = "tw:text-5xl",
}: CardVisualProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const canShowImage = Boolean(card.imageUrl && failedUrl !== card.imageUrl);

  if (canShowImage && card.imageUrl) {
    return (
      <img
        src={card.imageUrl}
        alt={card.nom}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        // Requête CORS sans identifiants : Wikimedia ne reçoit ni ne dépose aucun cookie (aucun traceur tiers).
        crossOrigin="anonymous"
        onError={() => setFailedUrl(card.imageUrl ?? null)}
        className={imgClassName}
      />
    );
  }

  return (
    <span className={emojiClassName} role="img" aria-label={card.nom}>
      {card.illustration}
    </span>
  );
}
