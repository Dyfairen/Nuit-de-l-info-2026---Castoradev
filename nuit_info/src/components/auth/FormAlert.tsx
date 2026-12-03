import type { ReactNode } from "react";

interface FormAlertProps {
  tone: "error" | "success" | "info";
  children: ReactNode;
}

const TONES = {
  error: "tw:border-[var(--color-museum-crimson)]/45 tw:bg-[var(--color-museum-crimson)]/10 tw:text-[#fecaca]",
  success: "tw:border-[var(--color-museum-emerald)]/40 tw:bg-[var(--color-museum-emerald)]/10 tw:text-[#a7f3d0]",
  info: "tw:border-[var(--color-museum-accent-light)]/40 tw:bg-[var(--color-museum-accent-light)]/10 tw:text-[#bae6fd]",
};

/** Message annoncé aux lecteurs d'écran (role="alert" pour les erreurs, "status" sinon). */
export default function FormAlert({ tone, children }: FormAlertProps) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`tw:rounded-[0.625rem] tw:border tw:px-4 tw:py-3 tw:text-sm ${TONES[tone]}`}
    >
      {children}
    </div>
  );
}
