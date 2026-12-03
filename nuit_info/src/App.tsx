import { BrowserRouter, Routes, Route, Outlet, useLocation } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";
import Header from "./components/Header";
import Footer from "./components/Footer";

const Exemple = lazy(() => import("./pages/Exemple"));
const NotFound = lazy(() => import("./pages/NotFound"));


function ScrollToTop() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);

    const handleLinkClick = (e: MouseEvent) => {
      const target = e.target as HTMLAnchorElement;
      if (target.tagName === "A" && target.href === window.location.href) {
        window.scrollTo(0, 0);
      }
    };

    document.addEventListener("click", handleLinkClick);

    return () => {
      document.removeEventListener("click", handleLinkClick);
    };
  }, [location.pathname]);

  return null;
}

/**
 * Gabarit commun (header + footer) appliqué uniquement aux pages existantes.
 * La page 404 est volontairement placée en dehors de ce gabarit.
 */
function Layout() {
  return (
    <>
      <a href="#main" className="tw:sr-only tw:focus:not-sr-only tw:focus:absolute tw:focus:z-50 tw:focus:p-3 tw:focus:bg-white tw:focus:text-blue-600 tw:focus:underline">
        Aller au contenu principal
      </a>
      <Header />
      <main id="main" tabIndex={-1} className="tw:flex-grow tw:w-full tw:focus:outline-none">
        <Outlet />
      </main>
      <Footer />
    </>
  );
}

function PageFallback() {
  return (
    <div className="tw:flex tw:min-h-[50vh] tw:flex-col tw:items-center tw:justify-center tw:gap-4">
      <div
        className="tw:h-10 tw:w-10 tw:animate-spin tw:rounded-full tw:border-4 tw:border-gray-200 tw:border-t-blue-500"
        aria-hidden="true"
      />
      <p className="tw:text-gray-500">Chargement de la page…</p>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Suspense fallback={<PageFallback />}>
        <Routes>
        {/* Pages existantes : affichées avec le header et le footer */}
        <Route element={<Layout />}>
          <Route path="/exemple" element={<Exemple />} />
        </Route>
        {/* Catch-all : toute URL inconnue renvoie la page 404 (sans header/footer) */}
        <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
