import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="tw:flex tw:min-h-screen tw:flex-col tw:items-center tw:justify-center tw:gap-4 tw:px-4 tw:text-center">
      <p className="tw:text-7xl tw:font-extrabold tw:text-[var(--color-museum-accent-light)]">404</p>
      <h1 className="tw:text-2xl tw:font-bold tw:text-white">
        Page introuvable
      </h1>
      <p className="tw:max-w-md tw:text-[var(--color-museum-muted)]">
        La page que vous recherchez n&apos;existe pas ou a été déplacée.
      </p>
      <Link
        to="/"
        className="btn btn-primary tw:mt-2"
      >
        Retour à l&apos;accueil
      </Link>
    </div>
  );
}
