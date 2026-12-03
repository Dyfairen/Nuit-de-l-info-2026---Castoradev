import { useState, type InputHTMLAttributes } from "react";

interface PasswordInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  id: string;
}

/** Champ mot de passe avec bouton afficher / masquer accessible. */
export default function PasswordInput({ id, className, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="tw:relative">
      <input
        id={id}
        type={visible ? "text" : "password"}
        className={`form-input tw:pr-12 ${className ?? ""}`}
        spellCheck={false}
        autoCapitalize="none"
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
        aria-pressed={visible}
        aria-controls={id}
        className="tw:absolute tw:inset-y-0 tw:right-0 tw:flex tw:w-11 tw:items-center tw:justify-center tw:rounded-r-[0.625rem] tw:text-[var(--color-museum-muted)] tw:hover:text-white"
      >
        <svg viewBox="0 0 24 24" className="tw:h-5 tw:w-5" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          {visible ? (
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A9.8 9.8 0 0 1 12 5c5 0 9 4.5 10 7a12.6 12.6 0 0 1-3 4.2M6.2 6.2C4 7.6 2.6 9.8 2 12c1 2.5 5 7 10 7a9.6 9.6 0 0 0 5.8-2.2"
            />
          ) : (
            <>
              <path strokeLinecap="round" strokeLinejoin="round" d="M2 12c1-2.5 5-7 10-7s9 4.5 10 7c-1 2.5-5 7-10 7S3 14.5 2 12Z" />
              <circle cx="12" cy="12" r="3" />
            </>
          )}
        </svg>
      </button>
    </div>
  );
}
