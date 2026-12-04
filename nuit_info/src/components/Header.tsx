import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { formatBadgeCoins, formatCoins, type Profile } from "../store/profile";
import { getCachedProfile, getCurrentProfile, logout, PROFILE_UPDATED_EVENT, subscribeToProfile } from "../store/profileRepo";
import AccountModal from "./auth/AccountModal";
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
  const [accountOpen, setAccountOpen] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const menuOpen = menuOpenPath === location.pathname;

  useEffect(() => {
    let active = true;

    const refreshProfile = async (preferCache: boolean) => {
      if (preferCache) {
        const cached = getCachedProfile();
        if (cached) {
          setProfile(cached);
          return;
        }
      }
      const current = await getCurrentProfile();
      if (active) setProfile(current);
    };

    void refreshProfile(true);

    const handleStorage = () => {
      void refreshProfile(false);
    };
    const handleProfileEvent = () => {
      void refreshProfile(true);
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener(PROFILE_UPDATED_EVENT, handleProfileEvent);

    return () => {
      active = false;
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(PROFILE_UPDATED_EVENT, handleProfileEvent);
    };
  }, []);

  const profileId = profile?.id ?? null;

  useEffect(() => {
    if (!profileId) return;
    return subscribeToProfile(profileId, setProfile);
  }, [profileId]);

  useEffect(() => {
    if (!menuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpenPath(null);
        menuBtnRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  const loginState =
    location.pathname === "/login" || location.pathname === "/inscription"
      ? undefined
      : { from: location.pathname + location.search };

  const handleLogout = async () => {
    await logout();
    setProfile(null);
    setAccountOpen(false);
    setMenuOpenPath(null);
    window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
    if (PROTECTED_PATHS.has(location.pathname)) {
      navigate("/");
    }
  };

  const handleAccountDeleted = () => {
    setProfile(null);
    setAccountOpen(false);
    setMenuOpenPath(null);
    window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
    if (PROTECTED_PATHS.has(location.pathname)) {
      navigate("/");
    }
  };

  const headerCoinsLabel = profile ? formatBadgeCoins(profile.coins) : "";
  const headerCoinsTitle = profile ? `Solde : ${formatCoins(profile.coins)} coins` : "";

  return (
    <header className="tw:sticky tw:top-0 tw:z-40 tw:border-b tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/90 tw:backdrop-blur-md">
      <div className="tw:mx-auto tw:flex tw:h-[var(--header-height)] tw:max-w-7xl tw:items-center tw:justify-between tw:gap-4 tw:px-4 tw:sm:px-6 tw:lg:px-8">
        {/* Identité du site */}
        <Link
          to="/"
          className="tw:group tw:flex tw:items-center tw:gap-3 tw:rounded-lg tw:py-1 tw:no-underline"
        >
          <OwlLogo className="tw:h-11 tw:w-11 tw:shrink-0 tw:transition-transform tw:group-hover:rotate-12" />
          <span className="tw:flex tw:flex-col">
            <span className="tw:text-sm tw:font-extrabold tw:tracking-tight tw:text-white tw:sm:text-base">
              Owl Ways Thinking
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
                <span className="points-pill" title={headerCoinsTitle}>
                  <span aria-hidden="true">🪙</span>
                  <span>{headerCoinsLabel} coins</span>
                </span>
                <button
                  type="button"
                  onClick={() => setAccountOpen(true)}
                  title="Gérer mon compte"
                  aria-label={`Gérer le compte de ${profile.pseudo}`}
                  className="tw:max-w-[10rem] tw:cursor-pointer tw:truncate tw:rounded-lg tw:border tw:border-transparent tw:bg-transparent tw:px-2 tw:py-1 tw:text-sm tw:font-semibold tw:text-white tw:transition-colors hover:tw:border-[var(--color-museum-border)] hover:tw:bg-white/5"
                >
                  {profile.pseudo}
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="btn btn-secondary tw:min-h-9 tw:px-3 tw:py-1.5 tw:text-xs"
                >
                  Déconnexion
                </button>
              </>
            ) : (
              <Link to="/login" state={loginState} className="btn btn-primary tw:min-h-10 tw:px-4 tw:py-2 tw:text-sm">
                Connexion
              </Link>
            )}
          </div>

          <button
            ref={menuBtnRef}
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
                <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpenPath(null);
                      setAccountOpen(true);
                    }}
                    className="tw:cursor-pointer tw:rounded-lg tw:border tw:border-[var(--color-museum-border)] tw:bg-white/5 tw:px-2.5 tw:py-1 tw:text-sm tw:font-semibold tw:text-white"
                  >
                    {profile.pseudo}
                  </button>
                  <span className="points-pill" title={headerCoinsTitle}>
                    {headerCoinsLabel} coins
                  </span>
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
              <Link to="/login" state={loginState} className="btn btn-primary tw:w-full">
                Connexion
              </Link>
            )}
          </div>
        </div>
      )}

      {accountOpen && profile && (
        <AccountModal
          profile={profile}
          onClose={() => setAccountOpen(false)}
          onDeleted={handleAccountDeleted}
        />
      )}
    </header>
  );
}
