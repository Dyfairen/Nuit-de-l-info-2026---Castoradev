import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import type { Profile } from "../store/profile";
import { getCurrentProfile, logout, PROFILE_UPDATED_EVENT } from "../store/profileRepo";
import OwlLogo from "./OwlLogo";

interface NavItem {
  label: string;
  path: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Accueil", path: "/" },
  { label: "Gacha", path: "/gacha" },
  { label: "Casino", path: "/casino" },
  { label: "Collection", path: "/collection" },
];

const PROTECTED_PATHS = new Set(["/gacha", "/casino", "/collection"]);

export { PROFILE_UPDATED_EVENT };

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpenPath, setMenuOpenPath] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const menuOpen = menuOpenPath === location.pathname;

  useEffect(() => {
    let active = true;

    const refreshProfile = async () => {
      const current = await getCurrentProfile();
      if (active) setProfile(current);
    };

    void refreshProfile();

    const handleSync = () => {
      void refreshProfile();
    };

    window.addEventListener("storage", handleSync);
    window.addEventListener(PROFILE_UPDATED_EVENT, handleSync);

    return () => {
      active = false;
      window.removeEventListener("storage", handleSync);
      window.removeEventListener(PROFILE_UPDATED_EVENT, handleSync);
    };
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpenPath(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  const handleLogout = async () => {
    await logout();
    setProfile(null);
    setMenuOpenPath(null);
    window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
    if (PROTECTED_PATHS.has(location.pathname)) {
      navigate("/");
    }
  };

  return (
    <header className="tw:sticky tw:top-0 tw:z-40 tw:border-b tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/90 tw:backdrop-blur-md">
      <div className="tw:mx-auto tw:flex tw:h-[var(--header-height)] tw:max-w-7xl tw:items-center tw:justify-between tw:gap-4 tw:px-4 tw:sm:px-6 tw:lg:px-8">
        {/* Identité du site */}
        <Link
          to="/"
          className="tw:group tw:flex tw:items-center tw:gap-3 tw:rounded-lg tw:py-1 tw:no-underline"
        >
<<<<<<< HEAD
          <OwlLogo className="tw:h-11 tw:w-11 tw:shrink-0 tw:transition-transform tw:group-hover:rotate-12" />
          <span className="tw:flex tw:flex-col">
            <span className="tw:text-sm tw:font-extrabold tw:tracking-tight tw:text-white sm:tw:text-base">
              Owl Ways Thinking
=======
          <span
            className="tw:flex tw:h-10 tw:w-10 tw:shrink-0 tw:items-center tw:justify-center tw:rounded-xl tw:border tw:border-[var(--color-museum-accent-light)]/40 tw:bg-[var(--color-museum-accent)]/25 tw:text-[var(--color-museum-accent-light)] tw:transition-colors tw:group-hover:bg-[var(--color-museum-accent)]/40"
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" className="tw:h-5 tw:w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 20h18M5 20V10m4 10V10m6 10V10m4 10V10M2 10l10-6 10 6H2Z" />
            </svg>
          </span>
          <span className="tw:flex tw:flex-col">
            <span className="tw:text-sm tw:font-extrabold tw:tracking-tight tw:text-white tw:sm:text-base">
              Musée des réussites
>>>>>>> 7ce750563e76a848f713103fc1e6e79e70ebc9b2982c20baac9b8874b1fd0ef1
            </span>
            <span className="tw:text-[11px] tw:font-medium tw:text-[var(--color-museum-muted)]">
              Musée des réussites · Les castordevs
            </span>
          </span>
        </Link>

        {/* Navigation bureau */}
        <nav aria-label="Navigation principale" className="tw:hidden tw:md:flex tw:md:items-center tw:md:gap-1">
          {NAV_ITEMS.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                aria-current={isActive ? "page" : undefined}
                className={`tw:rounded-lg tw:px-3.5 tw:py-2 tw:text-sm tw:font-semibold tw:no-underline tw:transition-colors ${
                  isActive
                    ? "tw:bg-[var(--color-museum-accent)]/25 tw:text-[var(--color-museum-accent-light)] tw:ring-1 tw:ring-[var(--color-museum-accent-light)]/40"
                    : "tw:text-[var(--color-museum-muted)] tw:hover:bg-white/5 tw:hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Zone utilisateur bureau + bouton menu mobile */}
        <div className="tw:flex tw:items-center tw:gap-2.5">
          <div className="tw:hidden tw:md:flex tw:md:items-center tw:md:gap-3">
            {profile ? (
              <>
                <span className="points-pill" title="Solde de points virtuels">
                  <span aria-hidden="true">★</span>
                  <span>{profile.points} pts</span>
                </span>
                <span className="tw:max-w-[9rem] tw:truncate tw:text-sm tw:font-semibold tw:text-white">
                  {profile.pseudo}
                </span>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="btn btn-secondary tw:min-h-9 tw:px-3 tw:py-1.5 tw:text-xs"
                >
                  Déconnexion
                </button>
              </>
            ) : (
              <Link to="/login" className="btn btn-primary tw:min-h-10 tw:px-4 tw:py-2 tw:text-sm">
                Connexion
              </Link>
            )}
          </div>

          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? "Fermer le menu de navigation" : "Ouvrir le menu de navigation"}
            onClick={() =>
              setMenuOpenPath((prev) => (prev === location.pathname ? null : location.pathname))
            }
            className="tw:inline-flex tw:h-11 tw:w-11 tw:items-center tw:justify-center tw:rounded-lg tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-surface)] tw:text-white tw:hover:border-[var(--color-museum-accent-light)]/50 tw:md:hidden"
          >
            <svg viewBox="0 0 24 24" className="tw:h-5 tw:w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              {menuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M4 12h16M4 17h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Menu mobile */}
      {menuOpen && (
        <div
          id="mobile-nav"
          className="tw:border-t tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-surface)] tw:px-4 tw:py-4 tw:md:hidden"
        >
          <nav aria-label="Navigation mobile" className="tw:flex tw:flex-col tw:gap-1.5">
            {NAV_ITEMS.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={isActive ? "page" : undefined}
                  className={`tw:flex tw:min-h-11 tw:items-center tw:rounded-lg tw:px-3.5 tw:text-sm tw:font-semibold tw:no-underline ${
                    isActive
                      ? "tw:bg-[var(--color-museum-accent)]/25 tw:text-[var(--color-museum-accent-light)]"
                      : "tw:text-[var(--color-museum-text)] tw:hover:bg-white/5"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="tw:mt-4 tw:border-t tw:border-[var(--color-museum-border)] tw:pt-4">
            {profile ? (
              <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3">
                <div className="tw:flex tw:items-center tw:gap-2.5">
                  <span className="tw:text-sm tw:font-semibold tw:text-white">{profile.pseudo}</span>
                  <span className="points-pill">{profile.points} pts</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="btn btn-secondary tw:w-full tw:sm:w-auto"
                >
                  Déconnexion
                </button>
              </div>
            ) : (
              <Link to="/login" className="btn btn-primary tw:w-full">
                Connexion
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
