import { Link, useLocation } from "react-router-dom";
import ShareButtons from "./ShareButtons";

interface FooterLink {
  label: string;
  to: string;
}

const QUICK_LINKS: FooterLink[] = [
  { label: "Accueil", to: "/" },
  { label: "Gacha du Musée", to: "/gacha" },
  { label: "Casino 3D", to: "/casino" },
  { label: "Collection du Musée", to: "/collection" },
  { label: "Connexion", to: "/login" },
];

const LEGAL_LINKS: FooterLink[] = [
  { label: "Mentions légales", to: "/mentions-legales" },
  { label: "Politique de confidentialité", to: "/confidentialite" },
  { label: "Cookies & mesure d'audience", to: "/confidentialite#traceurs" },
  { label: "Statistiques publiques", to: "/statistiques" },
  { label: "Jeu fictif & Probabilités", to: "/mentions-legales#jeu-responsable" },
];

export default function Footer() {
  const location = useLocation();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="tw:mt-auto tw:border-t tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-surface)]/85">
      <div className="tw:mx-auto tw:max-w-7xl tw:px-4 tw:py-10 tw:sm:px-6 tw:lg:px-8">
        <div className="tw:grid tw:grid-cols-1 tw:gap-8 tw:md:grid-cols-3">
          {/* Présentation */}
          <div>
            <p className="tw:text-base tw:font-extrabold tw:text-white">
              Musée des réussites de l&apos;Humanité
            </p>
            <p className="tw:mt-2 tw:text-sm tw:text-[var(--color-museum-muted)]">
              Application ludique de collection de cartes (2006–2046) conçue par l&apos;équipe{" "}
              <strong className="tw:font-semibold tw:text-white">Les castordevs</strong> lors de la
              20e édition de la Nuit de l&apos;Info (3–4 décembre 2026).
            </p>
            <p className="tw:mt-3 tw:inline-flex tw:items-center tw:gap-2 tw:rounded-full tw:border tw:border-[var(--color-museum-emerald)]/30 tw:bg-[var(--color-museum-emerald)]/10 tw:px-3 tw:py-1 tw:text-xs tw:font-semibold tw:text-[var(--color-museum-emerald)]">
              <span aria-hidden="true">●</span>
              Conforme by design · Zéro cookie · 100 % gratuit
            </p>
            <ShareButtons className="tw:mt-5" compact />
          </div>

          {/* Navigation */}
          <nav aria-label="Navigation du pied de page">
            <h2 className="tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-accent-light)]">
              Explorer le musée
            </h2>
            <ul className="tw:mt-3 tw:space-y-2 tw:p-0 tw:list-none">
              {QUICK_LINKS.map((link) => {
                const isActive = location.pathname === link.to;
                return (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      aria-current={isActive ? "page" : undefined}
                      className={`tw:inline-block tw:py-0.5 tw:text-sm tw:no-underline tw:transition-colors ${
                        isActive
                          ? "tw:font-semibold tw:text-[var(--color-museum-accent-light)]"
                          : "tw:text-[var(--color-museum-muted)] tw:hover:text-white"
                      }`}
                    >
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Informations légales */}
          <nav aria-label="Informations légales">
            <h2 className="tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-accent-light)]">
              Transparence &amp; Droit
            </h2>
            <ul className="tw:mt-3 tw:space-y-2 tw:p-0 tw:list-none">
              {LEGAL_LINKS.map((link) => {
                const isActive = location.pathname === link.to;
                return (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      aria-current={isActive ? "page" : undefined}
                      className={`tw:inline-block tw:py-0.5 tw:text-sm tw:no-underline tw:transition-colors ${
                        isActive
                          ? "tw:font-semibold tw:text-[var(--color-museum-accent-light)]"
                          : "tw:text-[var(--color-museum-muted)] tw:hover:text-white"
                      }`}
                    >
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        {/* Barre inférieure */}
        <div className="tw:mt-8 tw:flex tw:flex-col tw:items-start tw:justify-between tw:gap-4 tw:border-t tw:border-[var(--color-museum-border)] tw:pt-6 tw:text-xs tw:text-[var(--color-museum-muted)] tw:sm:flex-row tw:sm:items-center">
          <p>
            © 2026 Les castordevs — Projet open-source &amp; pédagogique (Nuit de l&apos;Info 2026).
            Aucun enjeu financier réel.
          </p>
          <button
            type="button"
            onClick={scrollToTop}
            className="btn btn-ghost tw:min-h-9 tw:px-3 tw:py-1.5 tw:text-xs"
          >
            Haut de page ↑
          </button>
        </div>
      </div>
    </footer>
  );
}
