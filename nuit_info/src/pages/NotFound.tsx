import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="tw:flex tw:min-h-screen tw:flex-col tw:items-center tw:justify-center tw:gap-4 tw:px-4 tw:text-center">
      <p className="tw:text-7xl tw:font-bold tw:text-gray-900">404</p>
      <h1 className="tw:text-2xl tw:font-bold tw:text-gray-900">
        Page introuvable
      </h1>
      <p className="tw:text-gray-600">
        La page que vous recherchez n&apos;existe pas ou a été déplacée.
      </p>
      <Link
        to="/"
        className="tw:mt-2 tw:rounded-md tw:bg-blue-600 tw:px-4 tw:py-2 tw:text-white tw:hover:bg-blue-700"
      >
        Retour à l&apos;accueil
      </Link>
    </div>
  );
}
