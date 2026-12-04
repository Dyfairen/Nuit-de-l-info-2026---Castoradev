import { BrowserRouter, Routes, Route, Outlet, useLocation } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";
import ProtectedRoute from "./auth/ProtectedRoute";
import Header from "./components/Header";
import Footer from "./components/Footer";
import Henri from "./components/Henri";
import { trackPageView } from "./lib/audience";

const Home = lazy(() => import("./pages/Home"));
const Exemple = lazy(() => import("./pages/Exemple"));
const Gacha = lazy(() => import("./pages/Gacha"));
const Casino = lazy(() => import("./pages/Casino"));
const Collection = lazy(() => import("./pages/Collection"));
const MentionsLegales = lazy(() => import("./pages/MentionsLegales"));
const Confidentialite = lazy(() => import("./pages/Confidentialite"));
const Statistiques = lazy(() => import("./pages/Statistiques"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Login = lazy(() => import("./pages/Login"));
const SignUp = lazy(() => import("./pages/SignUp"));

/** Mesure d'audience anonyme : +1 sur le compteur de la page affichée (voir src/lib/audience.ts). */
function AudienceTracker() {
  const { pathname } = useLocation();
  useEffect(() => {
    trackPageView(pathname);
  }, [pathname]);
  return null;
}

function ScrollToTop() {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const targetId = location.hash.slice(1);
      const element = document.getElementById(targetId);
      if (element) {
        element.scrollIntoView();
        return;
      }
    }

    window.scrollTo(0, 0);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const handleLinkClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement | null)?.closest("a");
      if (anchor && anchor.href === window.location.href && !anchor.hash) {
        window.scrollTo(0, 0);
      }
    };

    document.addEventListener("click", handleLinkClick);
    return () => document.removeEventListener("click", handleLinkClick);
  }, []);

  return null;
}

/**
 * Gabarit commun (header + footer) appliqué uniquement aux pages existantes.
 * La page 404 est volontairement placée en dehors de ce gabarit.
 */
function Layout() {
  return (
    <>
      <a
        href="#main"
        className="tw:sr-only tw:focus:not-sr-only tw:focus:fixed tw:focus:left-4 tw:focus:top-4 tw:focus:z-50 tw:focus:rounded-lg tw:focus:bg-[var(--color-museum-accent)] tw:focus:px-4 tw:focus:py-2.5 tw:focus:text-sm tw:focus:font-bold tw:focus:text-white tw:focus:shadow-lg"
      >
        Aller au contenu principal
      </a>
      <Header />
      <main id="main" tabIndex={-1} className="tw:flex-grow tw:w-full tw:focus:outline-none">
        <Outlet />
      </main>
      <Footer />
      <Henri />
    </>
  );
}

function PageFallback() {
  return (
    <div className="tw:flex tw:min-h-[50vh] tw:flex-col tw:items-center tw:justify-center tw:gap-4">
      <div
        className="tw:h-10 tw:w-10 tw:animate-spin tw:rounded-full tw:border-4 tw:border-[var(--color-museum-border)] tw:border-t-[var(--color-museum-accent-light)]"
        aria-hidden="true"
      />
      <p className="tw:text-sm tw:text-[var(--color-museum-muted)]">Chargement de la page…</p>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <ScrollToTop />
      <AudienceTracker />
      <Suspense fallback={<PageFallback />}>
        <Routes>
          {/* Pages existantes : affichées avec le header et le footer */}
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/exemple" element={<Exemple />} />
            <Route path="/mentions-legales" element={<MentionsLegales />} />
            <Route path="/confidentialite" element={<Confidentialite />} />
            <Route path="/statistiques" element={<Statistiques />} />
            <Route path="/login" element={<Login />} />
            <Route path="/inscription" element={<SignUp />} />
            {/* Pages réservées aux utilisateurs authentifiés */}
            <Route element={<ProtectedRoute />}>
              <Route path="/gacha" element={<Gacha />} />
              <Route path="/casino" element={<Casino />} />
              <Route path="/collection" element={<Collection />} />
            </Route>
          </Route>
          {/* Catch-all : toute URL inconnue renvoie la page 404 (sans header/footer) */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
