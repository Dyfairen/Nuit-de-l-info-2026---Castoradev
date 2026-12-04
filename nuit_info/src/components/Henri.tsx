// Henri le protogen : l'assistant du musée. Il apparaît dans un coin de l'écran, donne des
// informations parfaitement inutiles (et parfois de vraies explications intéressantes),
// et vient vraiment aider quand il détecte qu'on est bloqué sur une page.
// Sa fréquence d'intrusion se règle (muet → survolté) et le choix est enregistré en base
// (Firestore `preferences/{uid}`, voir src/store/preferencesRepo.ts).

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { HENRI_EVENT, type HenriMessage, type HenriMood } from "../henri/henriBus";
import { PAGE_HELP, STUCK_INTROS } from "../henri/henriHelp";
import { useStuckDetector, type StuckSignal } from "../henri/useStuckDetector";
import {
  SURVOLTE_CLOSE_REFUSALS,
  SURVOLTE_FACTS,
  SURVOLTE_TYPING_MESSAGE,
  survolteClickMessage,
  IDLE_FACTS,
  PAGE_FACTS,
  pickFact,
  pickInterestingFact,
} from "../henri/henriFacts";
import { PROFILE_UPDATED_EVENT } from "../store/profileRepo";
import {
  HENRI_LEVELS,
  loadPreferences,
  PREFERENCES_UPDATED_EVENT,
  setHenriLevel,
  type HenriLevel,
  type PlayerPreferences,
} from "../store/preferencesRepo";

interface LevelConfig {
  label: string;
  description: string;
  /** Intervalle entre deux interventions spontanées (null = jamais). */
  idleMs: number | null;
  /** Messages d'accueil à chaque changement de page. */
  pageMessages: boolean;
  /** Réactions aux cartes : aucune, seulement les importantes (légendaire/futur), ou toutes. */
  reactions: "none" | "priority" | "all";
  /** Fermeture automatique des bulles non prioritaires (null = jamais). */
  autoCloseMs: number | null;
  /** Aide quand Henri détecte qu'on est bloqué (bouton grisé, clics répétés, erreurs, long séjour). */
  help: boolean;
  /** Inactivité avant de proposer de l'aide (null = Henri n'aide que sur les signaux actifs). */
  stuckIdleMs: number | null;
  survolte: boolean;
}

const LEVELS: Record<HenriLevel, LevelConfig> = {
  muet: {
    label: "Muet",
    description: "Henri se tait complètement (même quand tu es bloqué). Seules ses oreilles dépassent.",
    idleMs: null,
    pageMessages: false,
    reactions: "none",
    autoCloseMs: 4_000,
    help: false,
    stuckIdleMs: null,
    survolte: false,
  },
  rare: {
    label: "Discret",
    description: "Seulement pour les cartes légendaires, quand tu es bloqué, et un fait toutes les 5 min.",
    idleMs: 5 * 60_000,
    pageMessages: false,
    reactions: "priority",
    autoCloseMs: 10_000,
    help: true,
    stuckIdleMs: null,
    survolte: false,
  },
  normal: {
    label: "Normal",
    description: "Réagit à tes tirages, t'aide si tu restes bloqué 45 s, un fait toutes les 90 s.",
    idleMs: 90_000,
    pageMessages: true,
    reactions: "all",
    autoCloseMs: 14_000,
    help: true,
    stuckIdleMs: 45_000,
    survolte: false,
  },
  bavard: {
    label: "Bavard",
    description: "Comme Normal, mais aide au bout de 30 s et un fait toutes les 30 s.",
    idleMs: 30_000,
    pageMessages: true,
    reactions: "all",
    autoCloseMs: 20_000,
    help: true,
    stuckIdleMs: 30_000,
    survolte: false,
  },
  survolte: {
    label: "Henri survolté ⚡",
    description: "Très intrusif : Henri commente tes clics, ta saisie, change de coin et refuse de partir.",
    idleMs: 12_000,
    pageMessages: true,
    reactions: "all",
    autoCloseMs: null,
    help: true,
    stuckIdleMs: 20_000,
    survolte: true,
  },
};

const MOOD_IMAGES: Record<HenriMood, string> = {
  hello: `${import.meta.env.BASE_URL}henri/hello.webp`,
  happy: `${import.meta.env.BASE_URL}henri/happy.webp`,
  shock: `${import.meta.env.BASE_URL}henri/shock.webp`,
  sad: `${import.meta.env.BASE_URL}henri/grumpy.webp`,
  blep: `${import.meta.env.BASE_URL}henri/blep.webp`,
  peek: `${import.meta.env.BASE_URL}henri/peek.webp`,
};

type Corner = "bottom-right" | "bottom-left" | "top-right" | "top-left";
const CORNERS: Corner[] = ["bottom-right", "bottom-left", "top-right", "top-left"];

const CORNER_CLASSES: Record<Corner, string> = {
  "bottom-right": "tw:bottom-3 tw:right-3 tw:items-end tw:sm:bottom-5 tw:sm:right-5",
  "bottom-left": "tw:bottom-3 tw:left-3 tw:flex-row-reverse tw:items-end tw:sm:bottom-5 tw:sm:left-5",
  "top-right": "tw:top-[calc(var(--header-height)+0.75rem)] tw:right-3 tw:items-start",
  "top-left": "tw:top-[calc(var(--header-height)+0.75rem)] tw:left-3 tw:flex-row-reverse tw:items-start",
};

/** Durée de l'animation de sortie de la bulle (doit correspondre à .henri-bubble-out dans index.css). */
const BUBBLE_EXIT_MS = 220;

/** Expressions empilées dans l'avatar pour un fondu enchaîné sans clignotement. */
const AVATAR_MOODS: HenriMood[] = ["hello", "happy", "shock", "sad", "blep"];

/** Intervalle minimal entre deux commentaires de clic en mode survolté. */
const SURVOLTE_CLICK_THROTTLE_MS = 6_000;

type Panel = "message" | "settings" | null;

export default function Henri() {
  const location = useLocation();
  const [level, setLevel] = useState<HenriLevel | null>(null);
  const [message, setMessage] = useState<HenriMessage | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [corner, setCorner] = useState<Corner>("bottom-right");
  const [saving, setSaving] = useState(false);
  /** Bulle en train de disparaître (animation de sortie avant démontage). */
  const [leaving, setLeaving] = useState(false);

  const closeTimerRef = useRef<number | null>(null);
  const leaveTimerRef = useRef<number | null>(null);
  const levelRef = useRef<HenriLevel | null>(null);
  const panelRef = useRef<Panel>(null);
  const greetedRef = useRef(false);
  const refusalsRef = useRef(0);
  const lastSurvolteClickRef = useRef(0);

  useEffect(() => {
    levelRef.current = level;
  }, [level]);
  useEffect(() => {
    panelRef.current = panel;
  }, [panel]);

  const config = level ? LEVELS[level] : null;

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const clearLeaveTimer = () => {
    if (leaveTimerRef.current !== null) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
  };

  /** Ferme la bulle en douceur : animation de sortie, puis démontage. */
  const closeBubble = useCallback((onlyIfMessage = false) => {
    if (onlyIfMessage && panelRef.current !== "message") return;
    clearLeaveTimer();
    setLeaving(true);
    leaveTimerRef.current = window.setTimeout(() => {
      leaveTimerRef.current = null;
      setLeaving(false);
      setMessage(null);
      setPanel(null);
    }, BUBBLE_EXIT_MS);
  }, []);

  /** Affiche un message (sans filtrage : le filtrage se fait en amont). */
  const show = useCallback((next: HenriMessage, autoCloseMs: number | null = null) => {
    clearCloseTimer();
    clearLeaveTimer();
    setLeaving(false);
    setMessage(next);
    setPanel("message");
    const lvl = levelRef.current;
    if (lvl && LEVELS[lvl].survolte) {
      // Henri survolté : il change de coin à chaque intervention, pour être sûr d'être vu.
      setCorner(CORNERS[Math.floor(Math.random() * CORNERS.length)]);
    }
    if (autoCloseMs !== null) {
      closeTimerRef.current = window.setTimeout(() => closeBubble(true), autoCloseMs);
    }
  }, [closeBubble]);

  /** Applique les règles du niveau d'intrusion avant d'afficher un message. */
  const maybeShow = useCallback(
    (msg: HenriMessage) => {
      const lvl = levelRef.current;
      if (!lvl || panelRef.current === "settings") return;
      const cfg = LEVELS[lvl];
      if (msg.kind === "reaction" && (cfg.reactions === "none" || (cfg.reactions === "priority" && !msg.priority))) return;
      if (msg.kind === "page" && !cfg.pageMessages) return;
      if (msg.kind === "idle" && cfg.idleMs === null) return;
      if (msg.kind === "help" && !cfg.help) return;
      // L'aide reste affichée jusqu'à ce qu'on la ferme : la personne est bloquée, elle a besoin de temps.
      show(msg, msg.priority || msg.kind === "help" ? null : cfg.autoCloseMs);
    },
    [show],
  );

  // Chargement des préférences (et rechargement à la connexion / déconnexion)
  useEffect(() => {
    let active = true;
    const load = async () => {
      const prefs = await loadPreferences();
      if (active) setLevel(prefs.henriLevel);
    };
    void load();
    const onPrefs = (e: Event) => {
      const detail = (e as CustomEvent<PlayerPreferences>).detail;
      if (detail) setLevel(detail.henriLevel);
    };
    const onProfile = () => void load();
    window.addEventListener(PREFERENCES_UPDATED_EVENT, onPrefs);
    window.addEventListener(PROFILE_UPDATED_EVENT, onProfile);
    return () => {
      active = false;
      window.removeEventListener(PREFERENCES_UPDATED_EVENT, onPrefs);
      window.removeEventListener(PROFILE_UPDATED_EVENT, onProfile);
    };
  }, []);

  // Messages envoyés par les pages (tirages, casino…)
  useEffect(() => {
    const onSay = (e: Event) => {
      const detail = (e as CustomEvent<HenriMessage>).detail;
      if (detail) maybeShow(detail);
    };
    window.addEventListener(HENRI_EVENT, onSay);
    return () => {
      window.removeEventListener(HENRI_EVENT, onSay);
      clearCloseTimer();
      clearLeaveTimer();
    };
  }, [maybeShow]);

  // Coucou au premier passage, puis message contextuel à chaque changement de page
  useEffect(() => {
    if (!level) return;
    const t = window.setTimeout(() => {
      if (!greetedRef.current) {
        if (level === "muet") return;
        greetedRef.current = true;
        show(
          { kind: "page", mood: "hello", text: "Hewo ! Je suis Henri le protogen, ton assistant. Je suis là pour t'aider (enfin, surtout pour être là)." },
          LEVELS[level].autoCloseMs,
        );
        return;
      }
      const facts = PAGE_FACTS[location.pathname];
      if (facts) maybeShow({ kind: "page", mood: "blep", text: pickFact(facts) });
    }, 1200);
    return () => window.clearTimeout(t);
    // Le niveau n'est volontairement pas une dépendance : changer de niveau ne doit pas relancer l'accueil.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, level === null]);

  // Interventions spontanées (uniquement si l'onglet est visible : sobriété oblige)
  useEffect(() => {
    if (!config?.idleMs) return;
    const isSurvolte = config.survolte;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible" || panelRef.current !== null) return; // ne coupe pas la parole
      const roll = Math.random();
      if (isSurvolte && roll < 0.6) {
        maybeShow({ kind: "idle", mood: "hello", text: pickFact(SURVOLTE_FACTS) });
      } else if (roll < (isSurvolte ? 0.75 : 0.3)) {
        maybeShow({ kind: "idle", mood: "happy", text: pickInterestingFact() });
      } else {
        maybeShow({ kind: "idle", mood: "blep", text: pickFact(IDLE_FACTS) });
      }
    }, config.idleMs);
    return () => window.clearInterval(id);
  }, [config, maybeShow]);

  // Détection de blocage : Henri vient vraiment aider
  const pathnameRef = useRef(location.pathname);
  useEffect(() => {
    pathnameRef.current = location.pathname;
  }, [location.pathname]);

  const handleStuck = useCallback(
    (signal: StuckSignal) => {
      const help = PAGE_HELP[pathnameRef.current];
      let text: string;
      let target = help?.target;
      if (signal.reason === "disabled") {
        const label = signal.label ? ` « ${signal.label} »` : "";
        text = `Le bouton${label} est grisé pour l'instant. ${
          signal.help ?? help?.stuck ?? "Il faut sans doute faire une autre action avant de pouvoir l'utiliser."
        }`;
        if (signal.help) target = undefined;
      } else if (signal.reason === "errors") {
        text = `${STUCK_INTROS.errors} ${
          help?.errors ?? help?.stuck ?? "Lis bien les messages en rouge : ils indiquent ce qu'il faut corriger."
        }`;
      } else {
        if (!help) return; // pas d'aide connue pour cette page (ex. page de lecture)
        text = `${STUCK_INTROS[signal.reason]} ${help.stuck}`;
      }
      maybeShow({ kind: "help", mood: "hello", text, target });
    },
    [maybeShow],
  );

  const pageHelp = PAGE_HELP[location.pathname];
  useStuckDetector({
    enabled: Boolean(config?.help),
    pathname: location.pathname,
    idleMs: pageHelp ? (config?.stuckIdleMs ?? null) : null,
    dwellMs: config?.help ? (pageHelp?.dwellMs ?? null) : null,
    onStuck: handleStuck,
  });

  /** « Montre-moi » : fait défiler jusqu'à l'élément utile et le met en surbrillance. */
  const showMe = (target: string) => {
    const candidates = Array.from(document.querySelectorAll<HTMLElement>(`[data-henri-target="${CSS.escape(target)}"]`));
    const el = candidates.find((c) => c.getClientRects().length > 0);
    if (!el) {
      show({ kind: "help", mood: "sad", text: "Hmm, je ne le vois pas à l'écran pour l'instant… Il apparaîtra quand ce sera possible !" }, 6_000);
      return;
    }
    refusalsRef.current = 0;
    clearCloseTimer();
    closeBubble();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    el.classList.add("henri-highlight");
    window.setTimeout(() => el.classList.remove("henri-highlight"), 3_200);
    if (el.matches("a, button, input, select, textarea, [tabindex]")) el.focus({ preventScroll: true });
  };

  // Henri survolté : commente les clics et la saisie de l'utilisateur
  useEffect(() => {
    if (!config?.survolte) return;
    const onClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement | null)?.closest("button, a");
      if (!target || target.closest("[data-henri]") || panelRef.current === "settings") return;
      const now = Date.now();
      if (now - lastSurvolteClickRef.current < SURVOLTE_CLICK_THROTTLE_MS || Math.random() > 0.6) return;
      lastSurvolteClickRef.current = now;
      const label = (target.getAttribute("aria-label") || target.textContent || "ce truc").trim().replace(/\s+/g, " ").slice(0, 40);
      show({ kind: "idle", mood: "hello", text: survolteClickMessage(label) });
    };
    const onFocus = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || panelRef.current === "settings" || target.closest("[data-henri]") || !target.matches("input:not([type=checkbox]):not([type=radio]), textarea")) return;
      show({ kind: "idle", mood: "hello", text: SURVOLTE_TYPING_MESSAGE });
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("focusin", onFocus);
    };
  }, [config, show]);

  const dismiss = () => {
    // Survolté, il ne se laisse pas fermer du premier coup.
    if (config?.survolte && refusalsRef.current < SURVOLTE_CLOSE_REFUSALS.length - 1) {
      show({ kind: "idle", mood: "sad", text: SURVOLTE_CLOSE_REFUSALS[refusalsRef.current] });
      refusalsRef.current += 1;
      return;
    }
    refusalsRef.current = 0;
    clearCloseTimer();
    closeBubble();
  };

  const anotherFact = () => {
    const interesting = Math.random() < 0.35;
    show(
      { kind: "idle", mood: interesting ? "happy" : "blep", text: interesting ? pickInterestingFact() : pickFact(IDLE_FACTS) },
      config?.autoCloseMs ?? null,
    );
  };

  const openSettings = () => {
    clearCloseTimer();
    clearLeaveTimer();
    setLeaving(false);
    setPanel("settings");
  };

  const chooseLevel = async (next: HenriLevel) => {
    if (saving) return;
    const previous = level;
    setSaving(true);
    setLevel(next);
    levelRef.current = next;
    refusalsRef.current = 0;
    try {
      await setHenriLevel(next);
    } finally {
      setSaving(false);
    }
    if (next === "muet") {
      setCorner("bottom-right");
      show({ kind: "idle", mood: "sad", text: "D'accord… je me tais. Clique sur mes oreilles si je te manque." }, LEVELS.muet.autoCloseMs);
    } else if (next === "survolte") {
      show({ kind: "idle", mood: "shock", text: "HENRI SURVOLTÉ ACTIVÉ ⚡ ! Ma visière clignote à fond : il semble que tu aies besoin de beaucoup, BEAUCOUP d'aide. Je suis là. Tout le temps." });
    } else if (previous === "muet") {
      setCorner("bottom-right");
      show({ kind: "idle", mood: "hello", text: `Hewo, me revoilà ! Réglé sur « ${LEVELS[next].label} ».` }, LEVELS[next].autoCloseMs);
    } else {
      setCorner("bottom-right");
      show({ kind: "idle", mood: "happy", text: `C'est noté : mode « ${LEVELS[next].label} ». Enregistré dans ton profil !` }, LEVELS[next].autoCloseMs);
    }
  };

  // Préférences pas encore chargées : on n'affiche rien (pas de flash pour les joueurs qui l'ont fait taire).
  if (!level || !config) return null;

  // Henri au repos (muet, ou rien à dire en mode discret) : seul le bout des oreilles dépasse.
  if (panel === null && (level === "muet" || level === "rare")) {
    return (
      <button
        type="button"
        data-henri
        onClick={openSettings}
        className="henri-peek tw:fixed tw:bottom-0 tw:right-4 tw:z-40 tw:h-14 tw:w-20 tw:cursor-pointer tw:overflow-hidden tw:border-0 tw:bg-transparent tw:p-0"
        aria-label="Henri le protogen est au repos : ouvrir ses réglages"
        title="Henri (réglages)"
      >
        <img src={MOOD_IMAGES.peek} alt="" className="tw:h-20 tw:w-20 tw:object-cover tw:object-top" />
      </button>
    );
  }

  const isTop = corner.startsWith("top");
  const isLeft = corner.endsWith("left");
  const mood: HenriMood = panel === "settings" ? "hello" : (message?.mood ?? "blep");

  return (
    <aside
      key={corner}
      data-henri
      aria-label="Henri le protogen, assistant du musée"
      className={`henri-enter tw:pointer-events-none tw:fixed tw:z-40 tw:flex tw:max-w-[calc(100vw-1.5rem)] tw:gap-2 ${CORNER_CLASSES[corner]}`}
    >
      {panel !== null && (
        <div
          key={panel === "message" ? message?.text : "settings"}
          className={`henri-bubble ${leaving ? "henri-bubble-out" : ""} tw:pointer-events-auto tw:relative tw:w-80 tw:max-w-[calc(100vw-9rem)] tw:rounded-2xl tw:border-2 tw:border-black tw:bg-[#fffbe6] tw:p-3.5 tw:text-sm tw:text-slate-900 tw:shadow-[4px_4px_0_#000] ${
            isTop ? "tw:mt-10" : "tw:mb-10"
          }`}
          style={{ transformOrigin: `${isTop ? "top" : "bottom"} ${isLeft ? "left" : "right"}` }}
        >
          <div className="tw:flex tw:items-center tw:justify-between tw:gap-2">
            <p className="tw:m-0 tw:text-[11px] tw:font-extrabold tw:uppercase tw:tracking-wider tw:text-orange-600">
              {panel === "settings" ? "Réglages de Henri" : message?.kind === "help" ? "Henri le protogen t'aide" : "Henri le protogen"}
            </p>
            {panel === "message" && (
              <button
                type="button"
                onClick={openSettings}
                className="tw:cursor-pointer tw:rounded-md tw:border tw:border-black/30 tw:bg-white tw:px-1.5 tw:py-0.5 tw:text-xs tw:text-black tw:hover:bg-slate-100"
                aria-label="Régler la fréquence d'intervention de Henri"
                title="Réglages"
              >
                ⚙️
              </button>
            )}
          </div>

          {panel === "message" && message && (
            <>
              <p className="tw:mt-1 tw:mb-0 tw:leading-snug" role="status" aria-live="polite">
                {message.text}
              </p>
              <div className="tw:mt-3 tw:flex tw:flex-wrap tw:gap-1.5">
                {message.target && (
                  <button
                    type="button"
                    onClick={() => message.target && showMe(message.target)}
                    className="tw:cursor-pointer tw:rounded-md tw:border tw:border-black tw:bg-sky-300 tw:px-2.5 tw:py-1 tw:text-xs tw:font-bold tw:text-black tw:hover:bg-sky-200"
                  >
                    👉 Montre-moi
                  </button>
                )}
                <button
                  type="button"
                  onClick={dismiss}
                  className="tw:cursor-pointer tw:rounded-md tw:border tw:border-black tw:bg-yellow-300 tw:px-2.5 tw:py-1 tw:text-xs tw:font-bold tw:text-black tw:hover:bg-yellow-200"
                >
                  Merci Henri !
                </button>
                <button
                  type="button"
                  onClick={anotherFact}
                  className="tw:cursor-pointer tw:rounded-md tw:border tw:border-black tw:bg-white tw:px-2.5 tw:py-1 tw:text-xs tw:font-bold tw:text-black tw:hover:bg-slate-100"
                >
                  Encore un fait
                </button>
                <button
                  type="button"
                  onClick={() => void chooseLevel("muet")}
                  className="tw:cursor-pointer tw:rounded-md tw:border tw:border-transparent tw:bg-transparent tw:px-1.5 tw:py-1 tw:text-xs tw:font-semibold tw:text-slate-600 tw:underline tw:hover:text-black"
                >
                  Tais-toi
                </button>
              </div>
            </>
          )}

          {panel === "settings" && (
            <fieldset className="tw:mt-2 tw:mb-0 tw:border-0 tw:p-0">
              <legend className="tw:mb-2 tw:text-xs tw:text-slate-700">
                À quelle fréquence Henri peut-il intervenir ? Ton choix est enregistré dans ton profil.
              </legend>
              <div className="tw:space-y-1.5">
                {HENRI_LEVELS.map((id) => (
                  <label
                    key={id}
                    className={`tw:flex tw:cursor-pointer tw:items-start tw:gap-2 tw:rounded-lg tw:border tw:p-2 ${
                      level === id ? "tw:border-black tw:bg-yellow-200" : "tw:border-black/15 tw:bg-white tw:hover:bg-yellow-50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="henri-level"
                      value={id}
                      checked={level === id}
                      disabled={saving}
                      onChange={() => void chooseLevel(id)}
                      className="tw:mt-0.5"
                    />
                    <span>
                      <span className="tw:block tw:text-xs tw:font-bold tw:text-black">{LEVELS[id].label}</span>
                      <span className="tw:block tw:text-[11px] tw:leading-snug tw:text-slate-600">{LEVELS[id].description}</span>
                    </span>
                  </label>
                ))}
              </div>
              <button
                type="button"
                onClick={() => closeBubble()}
                className="tw:mt-3 tw:cursor-pointer tw:rounded-md tw:border tw:border-black tw:bg-yellow-300 tw:px-2.5 tw:py-1 tw:text-xs tw:font-bold tw:text-black tw:hover:bg-yellow-200"
              >
                Fermer
              </button>
            </fieldset>
          )}

          {/* Pointe de la bulle vers Henri */}
          <span
            aria-hidden="true"
            className={`tw:absolute tw:h-5 tw:w-5 tw:rotate-45 tw:border-black tw:bg-[#fffbe6] ${isTop ? "tw:top-5" : "tw:bottom-5"} ${
              isLeft ? "tw:-left-3 tw:border-b-2 tw:border-l-2" : "tw:-right-3 tw:border-t-2 tw:border-r-2"
            }`}
          />
        </div>
      )}

      <button
        type="button"
        onClick={() => (panel === null ? anotherFact() : dismiss())}
        className={`henri-avatar tw:pointer-events-auto tw:h-24 tw:w-24 tw:shrink-0 tw:cursor-pointer tw:rounded-full tw:border-0 tw:bg-transparent tw:p-0 tw:sm:h-28 tw:sm:w-28 ${
          config.survolte ? "henri-survolte" : ""
        }`}
        aria-label={panel === null ? "Demander un fait à Henri" : "Fermer la bulle de Henri"}
        title="Henri le protogen"
      >
        <span className="henri-float tw:relative tw:block tw:h-full tw:w-full">
          {AVATAR_MOODS.map((m) => (
            <img
              key={m}
              src={MOOD_IMAGES[m]}
              alt=""
              decoding="async"
              className={`henri-face tw:absolute tw:inset-0 tw:h-full tw:w-full tw:object-contain tw:drop-shadow-[0_6px_12px_rgba(0,0,0,0.5)] ${
                m === mood ? "henri-face-active" : ""
              }`}
            />
          ))}
        </span>
        <span className="henri-nametag" aria-hidden="true">
          Henri
        </span>
      </button>
    </aside>
  );
}
