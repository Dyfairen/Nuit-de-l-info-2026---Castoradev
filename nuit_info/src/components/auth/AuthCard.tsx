import type { ReactNode } from "react";
import OwlLogo from "../OwlLogo";

interface AuthCardProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}

/** Gabarit commun des pages de connexion / inscription. */
export default function AuthCard({ title, subtitle, children, footer }: AuthCardProps) {
  return (
    <div className="page-container tw:flex tw:justify-center">
      <section className="museum-panel tw:w-full tw:max-w-md tw:p-6 tw:sm:p-8" aria-labelledby="auth-title">
        <div className="tw:flex tw:flex-col tw:items-center tw:text-center">
          <OwlLogo className="tw:h-20 tw:w-20 tw:drop-shadow-[0_8px_20px_rgba(212,169,74,0.25)]" />
          <p className="tw:mt-3 tw:text-xs tw:font-bold tw:uppercase tw:tracking-[0.2em] tw:text-[var(--color-owl-gold)]">
            Owl Ways Thinking
          </p>
          <h1 id="auth-title" className="page-title tw:mt-1 tw:text-2xl tw:sm:text-3xl">
            {title}
          </h1>
          {subtitle && <p className="page-subtitle tw:text-sm">{subtitle}</p>}
        </div>

        <div className="tw:mt-6">{children}</div>

        {footer && (
          <div className="tw:mt-6 tw:border-t tw:border-[var(--color-museum-border)] tw:pt-5 tw:text-center tw:text-sm tw:text-[var(--color-museum-muted)]">
            {footer}
          </div>
        )}
      </section>
    </div>
  );
}
