import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";

/**
 * Protège les routes réservées aux utilisateurs connectés (/gacha, /casino, /collection…).
 * Usage : <Route element={<ProtectedRoute />}> … </Route>
 * Rappel : c'est un confort d'interface ; la vraie protection est la vérification du jeton côté serveur.
 */
export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="tw:flex tw:min-h-[50vh] tw:items-center tw:justify-center" role="status">
        <p className="tw:text-sm tw:text-[var(--color-museum-muted)]">Vérification de la session…</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  return <Outlet />;
}
