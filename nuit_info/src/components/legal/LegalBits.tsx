// Petits éléments partagés par les pages légales (mentions, confidentialité, statistiques).

import { useEffect, useState, type ReactNode } from "react";
import { isTodo } from "../../data/siteInfo";
import {
  AUDIENCE_OPTOUT_EVENT,
  browserRefusesTracking,
  isAudienceOptedOut,
  setAudienceOptOut,
} from "../../lib/audience";

/** Affiche une information légale ; si elle reste à compléter, elle est surlignée en ambre. */
export function Fill({ value }: { value: string }) {
  if (!isTodo(value)) return <strong className="tw:font-semibold tw:text-white">{value}</strong>;
  return (
    <mark className="tw:rounded tw:bg-amber-400/20 tw:px-1 tw:font-semibold tw:text-amber-200">{value}</mark>
  );
}

export function LegalSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="museum-panel tw:scroll-mt-24 tw:p-6">
      <h2 className="tw:text-xl tw:font-bold tw:text-white">{title}</h2>
      <div className="legal-prose tw:mt-4 tw:space-y-3 tw:text-sm tw:text-[var(--color-museum-muted)]">{children}</div>
    </section>
  );
}

export function LegalSummary({ label, links }: { label: string; links: { id: string; label: string }[] }) {
  return (
    <nav aria-label={label} className="museum-panel tw:p-5 tw:lg:sticky tw:lg:top-24">
      <h2 className="tw:text-sm tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-accent-light)]">
        Sommaire
      </h2>
      <ul className="tw:mt-3 tw:list-none tw:space-y-1.5 tw:p-0">
        {links.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              className="tw:block tw:rounded-lg tw:px-3 tw:py-2 tw:text-sm tw:text-[var(--color-museum-muted)] tw:no-underline tw:transition-colors tw:hover:bg-white/5 tw:hover:text-white"
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * Choix de la mesure d'audience : deux boutons de même taille et de même style,
 * accepter et refuser sont aussi simples l'un que l'autre.
 */
export function AudienceChoice() {
  const [optedOut, setOptedOut] = useState(() => isAudienceOptedOut());
  const forcedByBrowser = browserRefusesTracking();

  useEffect(() => {
    const sync = () => setOptedOut(isAudienceOptedOut());
    window.addEventListener(AUDIENCE_OPTOUT_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(AUDIENCE_OPTOUT_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const choiceClass = (active: boolean) =>
    `btn tw:min-w-[11rem] ${active ? "btn-primary" : "btn-secondary"}`;

  return (
    <div className="tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/80 tw:p-4">
      <h3 className="tw:m-0 tw:text-sm tw:font-bold tw:text-white">Votre choix pour la mesure d&apos;audience</h3>
      <p className="tw:mt-2 tw:text-sm" role="status">
        État actuel :{" "}
        <strong className="tw:text-white">
          {optedOut ? "vos visites ne sont pas comptées" : "vos visites sont comptées anonymement"}
        </strong>
        {forcedByBrowser && " (votre navigateur envoie le signal « Global Privacy Control » ou « Do Not Track » : nous le respectons)"}
        .
      </p>
      <div className="tw:mt-3 tw:flex tw:flex-wrap tw:gap-2" role="group" aria-label="Mesure d'audience">
        <button
          type="button"
          className={choiceClass(!optedOut)}
          aria-pressed={!optedOut}
          disabled={forcedByBrowser}
          onClick={() => setAudienceOptOut(false)}
        >
          Compter mes visites
        </button>
        <button
          type="button"
          className={choiceClass(optedOut)}
          aria-pressed={optedOut}
          disabled={forcedByBrowser}
          onClick={() => setAudienceOptOut(true)}
        >
          Ne pas compter mes visites
        </button>
      </div>
      <p className="tw:mt-2 tw:text-xs">
        Si vous refusez, seul ce refus est mémorisé dans votre navigateur (clé{" "}
        <code className="tw:text-white">castordevs:v1:audience-optout</code>, la date du refus), pendant
        13 mois au plus, sans jamais être envoyé à personne.
      </p>
    </div>
  );
}
