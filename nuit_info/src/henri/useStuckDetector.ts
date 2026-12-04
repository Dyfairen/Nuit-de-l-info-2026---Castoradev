// Détecte qu'un visiteur est bloqué sur une page, pour que Henri vienne l'aider :
// - clic sur un bouton grisé (désactivé) ;
// - clics répétés rageusement au même endroit ;
// - messages d'erreur (role="alert") qui s'enchaînent ;
// - longue inactivité, ou long séjour sur une page de formulaire sans en sortir.
// Les éléments marqués `data-henri-ignore` (ex. booster qu'on clique vite) et Henri lui-même sont ignorés.

import { useEffect, useRef } from "react";

export type StuckReason = "disabled" | "rage" | "errors" | "idle" | "dwell";

export interface StuckSignal {
  reason: StuckReason;
  /** Pour un bouton grisé : explication fournie par `data-henri-help`, sinon son libellé. */
  help?: string;
  label?: string;
}

interface StuckDetectorOptions {
  enabled: boolean;
  pathname: string;
  /** Délai d'inactivité avant de proposer de l'aide (null = pas de détection d'inactivité). */
  idleMs: number | null;
  /** Délai de séjour sur une page de formulaire avant de proposer de l'aide (null = jamais). */
  dwellMs: number | null;
  onStuck: (signal: StuckSignal) => void;
}

const CHECK_INTERVAL_MS = 5_000;
const RAGE_WINDOW_MS = 1_400;
const RAGE_CLICKS = 4;
const RAGE_RADIUS_PX = 48;
const ERRORS_BEFORE_HELP = 2;
/** Délai minimal entre deux aides déclenchées par des clics (bouton grisé, clics rageurs). */
const CLICK_HELP_COOLDOWN_MS = 15_000;

const IGNORED = "[data-henri], [data-henri-ignore], canvas";

function labelOf(el: Element): string {
  return (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 50);
}

export function useStuckDetector({ enabled, pathname, idleMs, dwellMs, onStuck }: StuckDetectorOptions): void {
  const onStuckRef = useRef(onStuck);
  useEffect(() => {
    onStuckRef.current = onStuck;
  }, [onStuck]);

  useEffect(() => {
    if (!enabled) return;

    const enteredAt = Date.now();
    let lastActivity = enteredAt;
    let lastClickHelp = 0;
    let idleFired = false;
    let dwellFired = false;
    let errorsFired = false;
    let errorCount = 0;
    let recentClicks: { t: number; x: number; y: number }[] = [];

    const fire = (signal: StuckSignal) => onStuckRef.current(signal);
    const markActivity = () => {
      lastActivity = Date.now();
    };

    const onPointerDown = (e: PointerEvent) => {
      markActivity();
      // La cible réelle sous le pointeur (certains navigateurs ne ciblent pas les boutons désactivés).
      const hit = document.elementFromPoint(e.clientX, e.clientY) ?? (e.target as Element | null);
      if (!hit || hit.closest(IGNORED)) return;
      const now = Date.now();

      const disabled = hit.closest("button:disabled, [aria-disabled='true'], input:disabled, select:disabled");
      if (disabled && now - lastClickHelp > CLICK_HELP_COOLDOWN_MS) {
        lastClickHelp = now;
        const help = disabled.closest("[data-henri-help]")?.getAttribute("data-henri-help") ?? undefined;
        fire({ reason: "disabled", help, label: labelOf(disabled) });
        return;
      }

      recentClicks = recentClicks.filter((c) => now - c.t < RAGE_WINDOW_MS);
      recentClicks.push({ t: now, x: e.clientX, y: e.clientY });
      const near = recentClicks.filter((c) => Math.hypot(c.x - e.clientX, c.y - e.clientY) < RAGE_RADIUS_PX);
      if (near.length >= RAGE_CLICKS && now - lastClickHelp > CLICK_HELP_COOLDOWN_MS) {
        lastClickHelp = now;
        recentClicks = [];
        fire({ reason: "rage" });
      }
    };

    // Erreurs affichées par les formulaires (FormAlert, messages role="alert")
    const observer = new MutationObserver((mutations) => {
      if (errorsFired) return;
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (!(node instanceof Element) || node.closest(IGNORED)) continue;
          if (node.matches("[role='alert']") || node.querySelector("[role='alert']")) {
            errorCount += 1;
            if (errorCount >= ERRORS_BEFORE_HELP) {
              errorsFired = true;
              fire({ reason: "errors" });
              return;
            }
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    // Inactivité et long séjour : vérifiés toutes les 5 s, seulement si l'onglet est visible
    const interval = window.setInterval(() => {
      if (document.visibilityState !== "visible") {
        markActivity(); // le temps passé dans un autre onglet ne compte pas
        return;
      }
      const now = Date.now();
      if (idleMs !== null && !idleFired && now - lastActivity >= idleMs) {
        idleFired = true;
        fire({ reason: "idle" });
      } else if (dwellMs !== null && !dwellFired && now - enteredAt >= dwellMs) {
        dwellFired = true;
        fire({ reason: "dwell" });
      }
    }, CHECK_INTERVAL_MS);

    document.addEventListener("pointerdown", onPointerDown, { capture: true, passive: true });
    window.addEventListener("keydown", markActivity, { passive: true });
    window.addEventListener("wheel", markActivity, { passive: true });
    window.addEventListener("scroll", markActivity, { passive: true });

    return () => {
      observer.disconnect();
      window.clearInterval(interval);
      document.removeEventListener("pointerdown", onPointerDown, { capture: true });
      window.removeEventListener("keydown", markActivity);
      window.removeEventListener("wheel", markActivity);
      window.removeEventListener("scroll", markActivity);
    };
  }, [enabled, pathname, idleMs, dwellMs]);
}
