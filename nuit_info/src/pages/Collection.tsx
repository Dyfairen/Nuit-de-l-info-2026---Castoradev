import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { PROFILE_UPDATED_EVENT } from "../components/Header";
import CardVisual from "../components/CardVisual";
import MuseumCard from "../components/MuseumCard";
import { CARDS, getCard, loadCatalog } from "../data/cards";
import { RARITIES, RARITY_IDS, type RarityId } from "../data/rarities";
import { CATEGORIES, type Card, type CategoryId } from "../data/types";
import {
  collectionStats,
  discard,
  discardableCopies,
  discardValue,
  formatCoins,
  getCopies,
  throwAwayCard,
  type Profile,
} from "../store/profile";
import { getCurrentProfile, runProfileTransaction, subscribeToProfile } from "../store/profileRepo";
import { hideCard, loadPreferences, PREFERENCES_UPDATED_EVENT, unhideCards, type PlayerPreferences } from "../store/preferencesRepo";
import { henriSay } from "../henri/henriBus";
import { useModalFocus } from "../utils/useModalFocus";

type OwnershipFilter = "all" | "owned" | "missing" | "duplicates";
type SortOption = "catalog" | "rarity-desc" | "rarity-asc" | "copies-desc" | "year-desc";

const PAGE_SIZE = 48;
const SEARCH_DEBOUNCE_MS = 150;
const SEARCH_HAYSTACK_CACHE = new WeakMap<Card, string>();

function getCardSearchHaystack(card: Card): string {
  let hay = SEARCH_HAYSTACK_CACHE.get(card);
  if (hay === undefined) {
    hay = `${card.nom} ${card.description} ${card.annee} ${CATEGORIES[card.categorie]}`.toLowerCase();
    SEARCH_HAYSTACK_CACHE.set(card, hay);
  }
  return hay;
}

const CASINO_LABELS: Record<NonNullable<Card["casinoExclusive"]>, string> = {
  slot: "Machine à sous",
  blackjack: "Blackjack",
  roulette: "Roulette 00",
};

export default function Collection() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [rarityFilter, setRarityFilter] = useState<RarityId | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState<CategoryId | "all">("all");
  const [ownershipFilter, setOwnershipFilter] = useState<OwnershipFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("catalog");
  const [page, setPage] = useState(1);

  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [keepOne, setKeepOne] = useState(true);
  const [discardCount, setDiscardCount] = useState(1);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  /** Cartes jetées : masquées de l'album tant qu'elles ne sont pas ré-obtenues. */
  const [hiddenCards, setHiddenCards] = useState<ReadonlySet<string>>(() => new Set());
  const [confirmThrowAway, setConfirmThrowAway] = useState(false);
  const cardModalRef = useRef<HTMLDivElement>(null);
  const closeCardModal = useCallback(() => setSelectedCard(null), []);
  useModalFocus(Boolean(selectedCard), cardModalRef, closeCardModal);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const prefs = await loadPreferences();
      if (active) setHiddenCards(new Set(prefs.hiddenCards));
    };
    void load();
    const onPrefs = (e: Event) => {
      const detail = (e as CustomEvent<PlayerPreferences>).detail;
      if (detail) setHiddenCards(new Set(detail.hiddenCards));
    };
    window.addEventListener(PREFERENCES_UPDATED_EVENT, onPrefs);
    window.addEventListener(PROFILE_UPDATED_EVENT, load);
    return () => {
      active = false;
      window.removeEventListener(PREFERENCES_UPDATED_EVENT, onPrefs);
      window.removeEventListener(PROFILE_UPDATED_EVENT, load);
    };
  }, []);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const [current] = await Promise.all([getCurrentProfile(), loadCatalog()]);
      if (active) {
        setProfile(current);
        setLoading(false);
      }
    };

    void load();

    const handleSync = () => {
      void load();
    };

    window.addEventListener("storage", handleSync);
    window.addEventListener(PROFILE_UPDATED_EVENT, handleSync);
    return () => {
      active = false;
      window.removeEventListener("storage", handleSync);
      window.removeEventListener(PROFILE_UPDATED_EVENT, handleSync);
    };
  }, []);

  const profileId = profile?.id ?? null;
  const profileCollection = profile?.collection ?? null;

  useEffect(() => {
    const delay = search.trim() ? SEARCH_DEBOUNCE_MS : 0;
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!profileId) return;
    return subscribeToProfile(profileId, (synced) => {
      setProfile(synced);
    });
  }, [profileId]);

  const filteredCards = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase();
    const list = CARDS.filter((card) => {
      const copies = profileCollection ? (profileCollection[card.id] ?? 0) : 0;
      // Carte jetée et pas encore ré-obtenue : elle a disparu de l'album.
      if (copies === 0 && hiddenCards.has(card.id)) return false;
      if (rarityFilter !== "all" && card.rarete !== rarityFilter) return false;
      if (categoryFilter !== "all" && card.categorie !== categoryFilter) return false;
      if (ownershipFilter === "owned" && copies === 0) return false;
      if (ownershipFilter === "missing" && copies > 0) return false;
      if (ownershipFilter === "duplicates" && copies <= 1) return false;
      if (query && !getCardSearchHaystack(card).includes(query)) return false;
      return true;
    });

    if (sortBy === "catalog") return list;

    return [...list].sort((a, b) => {
      if (sortBy === "rarity-desc") {
        return RARITIES[b.rarete].ordre - RARITIES[a.rarete].ordre;
      }
      if (sortBy === "rarity-asc") {
        return RARITIES[a.rarete].ordre - RARITIES[b.rarete].ordre;
      }
      if (sortBy === "copies-desc") {
        const ca = profileCollection ? (profileCollection[a.id] ?? 0) : 0;
        const cb = profileCollection ? (profileCollection[b.id] ?? 0) : 0;
        return cb - ca;
      }
      return b.annee.localeCompare(a.annee);
    });
  }, [profileCollection, debouncedSearch, rarityFilter, categoryFilter, ownershipFilter, sortBy, hiddenCards]);

  // Nettoyage : une carte jetée qui a été ré-obtenue entre-temps redevient visible définitivement.
  useEffect(() => {
    if (!profile || hiddenCards.size === 0) return;
    const reobtained = [...hiddenCards].filter((id) => getCopies(profile, id) > 0);
    if (reobtained.length > 0) void unhideCards(reobtained);
  }, [profile, hiddenCards]);

  const totalPages = Math.max(1, Math.ceil(filteredCards.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedCards = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredCards.slice(start, start + PAGE_SIZE);
  }, [filteredCards, currentPage]);

  const duplicateSummary = useMemo(() => {
    if (!profile) return { count: 0, coins: 0 };
    let count = 0;
    let coins = 0;
    for (const cardId of Object.keys(profile.collection)) {
      if (!getCard(cardId)) continue;
      const extra = discardableCopies(profile, cardId, { keepOne: true });
      if (extra > 0) {
        count += extra;
        coins += discardValue(cardId, extra);
      }
    }
    return { count, coins };
  }, [profile]);

  const openModal = (card: Card) => {
    setSelectedCard(card);
    setConfirmThrowAway(false);
    setKeepOne(true);
    setDiscardCount(1);
    setErrorMsg(null);
  };

  const handleDiscardSelected = async (countToDiscard = discardCount) => {
    if (!profile || !selectedCard || isSaving) return;
    setErrorMsg(null);
    setFeedback(null);
    setIsSaving(true);
    try {
      const { profile: saved, result: res } = await runProfileTransaction(profile, (latest) => {
        const discardRes = discard(latest, selectedCard.id, countToDiscard, { keepOne });
        return { profile: discardRes.profile, result: discardRes };
      });
      setProfile(saved);
      window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
      setFeedback(
        `${countToDiscard} exemplaire(s) de « ${selectedCard.nom} » défaussé(s) : +${formatCoins(res.coinsGagnes)} coins !`,
      );
      const nextMax = discardableCopies(saved, selectedCard.id, { keepOne });
      if (nextMax === 0) {
        setDiscardCount(1);
      } else if (countToDiscard > nextMax) {
        setDiscardCount(nextMax);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Impossible de défausser cette carte.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleThrowAway = async () => {
    if (!profile || !selectedCard || isSaving) return;
    const card = selectedCard;
    setErrorMsg(null);
    setFeedback(null);
    setIsSaving(true);
    try {
      const { profile: saved } = await runProfileTransaction(profile, (latest) => ({
        profile: throwAwayCard(latest, card.id),
        result: null,
      }));
      await hideCard(card.id);
      setProfile(saved);
      window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
      setSelectedCard(null);
      setConfirmThrowAway(false);
      setFeedback(`« ${card.nom} » a été jetée et a disparu de votre album. Elle réapparaîtra si vous la tirez à nouveau.`);
      henriSay({
        kind: "reaction",
        mood: "sad",
        text: `Adieu « ${card.nom} »… Savais-tu qu'une carte jetée n'est plus dans ta collection ? Parce que tu l'as jetée.`,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Impossible de jeter cette carte.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDiscardAllDuplicates = async () => {
    if (!profile || duplicateSummary.count === 0 || isSaving) return;
    setErrorMsg(null);
    setFeedback(null);
    setIsSaving(true);
    try {
      const { profile: saved, result: summary } = await runProfileTransaction(profile, (latest) => {
        let current = latest;
        let totalCoins = 0;
        let totalDiscarded = 0;
        for (const cardId of Object.keys(latest.collection)) {
          if (!getCard(cardId)) continue;
          const extra = discardableCopies(current, cardId, { keepOne: true });
          if (extra > 0) {
            const res = discard(current, cardId, extra, { keepOne: true });
            current = res.profile;
            totalCoins += res.coinsGagnes;
            totalDiscarded += extra;
          }
        }
        return { profile: current, result: { totalCoins, totalDiscarded } };
      });
      setProfile(saved);
      window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
      setFeedback(
        `${summary.totalDiscarded} doublon(s) défaussé(s) pour un total de +${formatCoins(summary.totalCoins)} coins !`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur lors de la défausse des doublons.");
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="page-container">
        <div className="museum-panel tw:mx-auto tw:flex tw:max-w-xl tw:flex-col tw:items-center tw:gap-4 tw:p-10">
          <div
            className="tw:h-10 tw:w-10 tw:animate-spin tw:rounded-full tw:border-4 tw:border-[var(--color-museum-border)] tw:border-t-[var(--color-museum-accent-light)]"
            aria-hidden="true"
          />
          <p className="tw:text-sm tw:text-[var(--color-museum-muted)]">
            Chargement de votre album du Musée…
          </p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="page-container">
        <div className="museum-panel tw:mx-auto tw:max-w-xl tw:p-8 tw:text-center">
          <h1 className="page-title">Collection du Musée</h1>
          <p className="page-subtitle tw:mt-2">
            Connectez-vous pour accéder à votre album et gérer vos cartes.
          </p>
          <div className="tw:mt-6 tw:flex tw:justify-center tw:gap-3">
            <Link to="/login" state={{ from: "/collection" }} className="btn btn-primary">
              Se connecter
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const stats = collectionStats(profile, CARDS.length);
  const discoveryPercent = Math.round((stats.decouvertes / stats.total) * 100);
  const selectedCopies = selectedCard ? getCopies(profile, selectedCard.id) : 0;
  const maxDiscard = selectedCard
    ? discardableCopies(profile, selectedCard.id, { keepOne })
    : 0;
  const safeDiscardCount = Math.min(Math.max(1, discardCount), Math.max(1, maxDiscard));

  return (
    <>
      <Helmet>
        <title>Collection du Musée — Musée des réussites de l&apos;Humanité</title>
        <meta
          name="description"
          content="Parcourez votre album de cartes du Musée des réussites de l'Humanité, filtrez par rareté et convertissez vos doublons en coins."
        />
      </Helmet>

      <div className="page-container">
        {/* En-tête + statistiques */}
        <header className="tw:mb-8 tw:flex tw:flex-col tw:gap-5 tw:lg:flex-row tw:lg:items-end tw:lg:justify-between">
          <div>
            <span className="tw:inline-flex tw:items-center tw:gap-2 tw:rounded-full tw:border tw:border-[var(--color-museum-accent-light)]/35 tw:bg-[var(--color-museum-accent)]/20 tw:px-3.5 tw:py-1 tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-accent-light)]">
              Album encyclopédique · 2006–2046
            </span>
            <h1 className="page-title tw:mt-3">Collection du Musée</h1>
            <p className="page-subtitle tw:max-w-2xl">
              Explorez les {CARDS.length.toLocaleString("fr-FR")} cartes des grandes réussites de l&apos;Humanité et
              convertissez vos doublons en coins pour le casino.
            </p>
          </div>

          <div className="museum-panel tw:flex tw:flex-wrap tw:items-center tw:gap-4 tw:px-4 tw:py-3">
            <div>
              <p className="tw:text-[11px] tw:font-semibold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-muted)]">
                Découvertes
              </p>
              <p className="tw:text-sm tw:font-bold tw:text-white tw:tabular-nums">
                {stats.decouvertes} / {stats.total} ({discoveryPercent} %)
              </p>
            </div>
            <div className="tw:h-8 tw:w-px tw:bg-[var(--color-museum-border)]" aria-hidden="true" />
            <div>
              <p className="tw:text-[11px] tw:font-semibold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-muted)]">
                Exemplaires
              </p>
              <p className="tw:text-sm tw:font-bold tw:text-white tw:tabular-nums">
                {stats.totalExemplaires}
              </p>
            </div>
            <div className="tw:h-8 tw:w-px tw:bg-[var(--color-museum-border)]" aria-hidden="true" />
            <div>
              <p className="tw:text-[11px] tw:font-semibold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-muted)]">
                Doublons
              </p>
              <p className="tw:text-sm tw:font-bold tw:text-amber-300 tw:tabular-nums">
                {stats.doublons}
              </p>
            </div>
            <div className="tw:h-8 tw:w-px tw:bg-[var(--color-museum-border)]" aria-hidden="true" />
            <span className="points-pill" title="Solde de coins">
              <span aria-hidden="true">🪙</span>
              <span>{formatCoins(profile.coins)} coins</span>
            </span>
          </div>
        </header>

        {/* Barre de progression + action doublons */}
        <div className="museum-panel tw:mb-6 tw:flex tw:flex-col tw:gap-4 tw:p-4 tw:sm:flex-row tw:sm:items-center tw:sm:justify-between tw:sm:p-5">
          <div className="tw:flex-1">
            <div className="tw:flex tw:items-center tw:justify-between tw:text-xs tw:font-semibold">
              <span className="tw:text-[var(--color-museum-muted)]">Progression du musée</span>
              <span className="tw:text-white tw:tabular-nums">{discoveryPercent} %</span>
            </div>
            <div
              className="tw:mt-2 tw:h-2.5 tw:w-full tw:overflow-hidden tw:rounded-full tw:bg-[var(--color-museum-bg)]"
              role="progressbar"
              aria-valuenow={discoveryPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progression de la collection"
            >
              <div
                className="tw:h-full tw:rounded-full tw:bg-gradient-to-r tw:from-[var(--color-museum-accent)] tw:to-[var(--color-museum-accent-light)] tw:transition-all"
                style={{ width: `${discoveryPercent}%` }}
              />
            </div>
          </div>

          <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2.5">
            {duplicateSummary.count > 0 && (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleDiscardAllDuplicates()}
                className="btn btn-secondary tw:text-xs"
              >
                Défausser tous les doublons ({duplicateSummary.count} · +{formatCoins(duplicateSummary.coins)} coins)
              </button>
            )}
            <Link to="/gacha" className="btn btn-primary tw:text-xs">
              Ouvrir un pack Gacha
            </Link>
          </div>
        </div>

        {feedback && (
          <p
            role="status"
            className="tw:mb-5 tw:rounded-xl tw:border tw:border-[var(--color-museum-emerald)]/45 tw:bg-[var(--color-museum-emerald)]/10 tw:px-4 tw:py-3 tw:text-sm tw:text-[var(--color-museum-emerald)]"
          >
            {feedback}
          </p>
        )}
        {errorMsg && (
          <p
            role="alert"
            className="tw:mb-5 tw:rounded-xl tw:border tw:border-[var(--color-museum-crimson)]/45 tw:bg-[var(--color-museum-crimson)]/10 tw:px-4 tw:py-3 tw:text-sm tw:text-[#fca5a5]"
          >
            {errorMsg}
          </p>
        )}

        {/* Filtres et recherche */}
        <section aria-label="Filtres de la collection" className="museum-panel tw:mb-6 tw:p-4">
          <div className="tw:grid tw:grid-cols-1 tw:gap-3 tw:sm:grid-cols-2 tw:lg:grid-cols-5">
            <div>
              <label htmlFor="collection-search" className="form-label">
                Rechercher
              </label>
              <input
                id="collection-search"
                data-henri-target="collection-search"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Nom, année, mot-clé…"
                className="form-input"
              />
            </div>

            <div>
              <label htmlFor="collection-rarity" className="form-label">
                Rareté
              </label>
              <select
                id="collection-rarity"
                value={rarityFilter}
                onChange={(e) => {
                  setRarityFilter(e.target.value as RarityId | "all");
                  setPage(1);
                }}
                className="form-input"
              >
                <option value="all">Toutes les raretés</option>
                {RARITY_IDS.map((rid) => (
                  <option key={rid} value={rid}>
                    {RARITIES[rid].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="collection-category" className="form-label">
                Galerie
              </label>
              <select
                id="collection-category"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value as CategoryId | "all");
                  setPage(1);
                }}
                className="form-input"
              >
                <option value="all">Toutes les galeries</option>
                {(Object.keys(CATEGORIES) as CategoryId[]).map((cid) => (
                  <option key={cid} value={cid}>
                    {CATEGORIES[cid]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="collection-status" className="form-label">
                Statut
              </label>
              <select
                id="collection-status"
                value={ownershipFilter}
                onChange={(e) => {
                  setOwnershipFilter(e.target.value as OwnershipFilter);
                  setPage(1);
                }}
                className="form-input"
              >
                <option value="all">Toutes ({CARDS.length.toLocaleString("fr-FR")})</option>
                <option value="owned">Possédées ({stats.decouvertes.toLocaleString("fr-FR")})</option>
                <option value="missing">Manquantes ({(stats.total - stats.decouvertes).toLocaleString("fr-FR")})</option>
                <option value="duplicates">
                  Doublons ({stats.modelesAvecDoublons} modèles · +{stats.doublons} ex.)
                </option>
              </select>
            </div>

            <div>
              <label htmlFor="collection-sort" className="form-label">
                Trier par
              </label>
              <select
                id="collection-sort"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as SortOption);
                  setPage(1);
                }}
                className="form-input"
              >
                <option value="catalog">Ordre du catalogue</option>
                <option value="rarity-desc">Rareté (décroissante)</option>
                <option value="rarity-asc">Rareté (croissante)</option>
                <option value="copies-desc">Exemplaires possédés</option>
                <option value="year-desc">Année (récente d&apos;abord)</option>
              </select>
            </div>
          </div>

          <div className="tw:mt-3 tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3 tw:border-t tw:border-[var(--color-museum-border)]/70 tw:pt-3">
            <button
              type="button"
              role="switch"
              aria-checked={ownershipFilter === "owned"}
              onClick={() => {
                setOwnershipFilter((prev) => (prev === "owned" ? "all" : "owned"));
                setPage(1);
              }}
              className={`tw:inline-flex tw:cursor-pointer tw:items-center tw:gap-3 tw:rounded-xl tw:border tw:px-3.5 tw:py-2 tw:text-xs tw:font-bold tw:transition-colors ${
                ownershipFilter === "owned"
                  ? "tw:border-[var(--color-museum-emerald)]/60 tw:bg-[var(--color-museum-emerald)]/15 tw:text-[var(--color-museum-emerald)]"
                  : "tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/70 tw:text-[var(--color-museum-muted)] hover:tw:text-white"
              }`}
            >
              <span
                aria-hidden="true"
                className={`tw:relative tw:inline-flex tw:h-5 tw:w-9 tw:shrink-0 tw:items-center tw:rounded-full tw:transition-colors ${
                  ownershipFilter === "owned"
                    ? "tw:bg-[var(--color-museum-emerald)]"
                    : "tw:bg-[var(--color-museum-elevated)]"
                }`}
              >
                <span
                  className={`tw:inline-block tw:h-3.5 tw:w-3.5 tw:rounded-full tw:bg-white tw:shadow tw:transition-transform ${
                    ownershipFilter === "owned" ? "tw:translate-x-4.5" : "tw:translate-x-1"
                  }`}
                />
              </span>
              <span>Cartes obtenues uniquement</span>
              <span className="tw:rounded-full tw:bg-black/35 tw:px-2 tw:py-0.5 tw:text-[11px] tw:tabular-nums">
                {stats.decouvertes.toLocaleString("fr-FR")}
              </span>
            </button>

            {(search || rarityFilter !== "all" || categoryFilter !== "all" || ownershipFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setRarityFilter("all");
                  setCategoryFilter("all");
                  setOwnershipFilter("all");
                  setPage(1);
                }}
                className="btn btn-ghost tw:min-h-8 tw:px-3 tw:py-1 tw:text-xs"
              >
                Réinitialiser les filtres
              </button>
            )}
          </div>
        </section>

        {/* Grille des cartes */}
        {filteredCards.length === 0 ? (
          <div className="museum-panel tw:p-10 tw:text-center">
            <p className="tw:text-sm tw:text-[var(--color-museum-muted)]">
              Aucune carte ne correspond à vos filtres.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setRarityFilter("all");
                setCategoryFilter("all");
                setOwnershipFilter("all");
              }}
              className="btn btn-secondary tw:mt-4 tw:text-xs"
            >
              Réinitialiser les filtres
            </button>
          </div>
        ) : (
          <>
            <div className="tw:mb-4 tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2 tw:text-xs tw:text-[var(--color-museum-muted)]">
              <p>
                {filteredCards.length.toLocaleString("fr-FR")} carte(s) trouvée(s) · Page {currentPage} / {totalPages}
              </p>
            </div>

            <ul className="tw:grid tw:list-none tw:grid-cols-1 tw:gap-4 tw:p-0 tw:sm:grid-cols-2 tw:lg:grid-cols-3 tw:xl:grid-cols-4">
              {pagedCards.map((card) => {
                const copies = getCopies(profile, card.id);
                const owned = copies > 0;
                const duplicateCopies = Math.max(0, copies - 1);
                const rarity = RARITIES[card.rarete];

                return (
                  <li key={card.id}>
                    <button
                      type="button"
                      onClick={() => openModal(card)}
                      className={`tw:group tw:flex tw:h-full tw:w-full tw:flex-col tw:justify-between tw:rounded-2xl tw:border tw:p-4 tw:text-left tw:transition-all ${
                        duplicateCopies > 0
                          ? "tw:border-amber-400/55 tw:bg-[var(--color-museum-surface)] hover:tw:border-amber-300 hover:tw:-translate-y-0.5"
                          : owned
                            ? "tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-surface)] hover:tw:border-[var(--color-museum-accent-light)]/60 hover:tw:-translate-y-0.5"
                            : "tw:border-dashed tw:border-[var(--color-museum-border)]/70 tw:bg-[var(--color-museum-bg)]/60 tw:opacity-65 hover:tw:opacity-90"
                      }`}
                    >
                      <div>
                        <div className="tw:flex tw:items-center tw:justify-between tw:gap-2">
                          <span className={`rarity-badge rarity-${card.rarete}`}>{rarity.label}</span>
                          {duplicateCopies > 0 ? (
                            <span
                              className="tw:rounded-full tw:border tw:border-amber-400/50 tw:bg-amber-400/20 tw:px-2.5 tw:py-0.5 tw:text-xs tw:font-bold tw:text-amber-200 tw:tabular-nums"
                              title={`${copies} exemplaires possédés dont ${duplicateCopies} doublon(s)`}
                            >
                              ×{copies} · +{duplicateCopies} doublon{duplicateCopies > 1 ? "s" : ""}
                            </span>
                          ) : owned ? (
                            <span className="tw:rounded-full tw:border tw:border-[var(--color-museum-emerald)]/40 tw:bg-[var(--color-museum-emerald)]/15 tw:px-2.5 tw:py-0.5 tw:text-xs tw:font-bold tw:text-[var(--color-museum-emerald)] tw:tabular-nums">
                              ×1
                            </span>
                          ) : (
                            <span className="tw:text-xs tw:font-semibold tw:text-[var(--color-museum-muted)]">
                              🔒 Verrouillée
                            </span>
                          )}
                        </div>

                        <div className="tw:mt-3 tw:flex tw:items-center tw:gap-3">
                          <span
                            className={`tw:flex tw:h-14 tw:w-14 tw:shrink-0 tw:items-center tw:justify-center tw:overflow-hidden tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)] ${
                              owned ? "" : "tw:grayscale"
                            }`}
                          >
                            <CardVisual
                              card={card}
                              imgClassName="tw:h-full tw:w-full tw:object-cover"
                              emojiClassName="tw:text-3xl"
                            />
                          </span>
                          <div className="tw:min-w-0">
                            <h2 className="tw:truncate tw:text-base tw:font-bold tw:text-white">
                              {card.nom}
                            </h2>
                            <p className="tw:text-xs tw:text-[var(--color-museum-muted)]">
                              {card.annee} · {CATEGORIES[card.categorie]}
                            </p>
                            {card.casinoExclusive && (
                              <p className="tw:mt-1 tw:text-[11px] tw:font-semibold tw:text-amber-300">
                                ★ Exclusivité {CASINO_LABELS[card.casinoExclusive]}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="tw:mt-4 tw:flex tw:items-center tw:justify-between tw:border-t tw:border-[var(--color-museum-border)]/60 tw:pt-2.5 tw:text-xs">
                        <span className="tw:text-[var(--color-museum-muted)]">
                          {duplicateCopies > 0
                            ? "Défausser doublons"
                            : owned
                              ? "Voir détails / défausser"
                              : "Voir la fiche"}
                        </span>
                        <span className="tw:font-semibold tw:text-[var(--color-museum-accent-light)] tw:tabular-nums">
                          +{card.valeurCoinsDefausse} coins
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>

            {totalPages > 1 && (
              <nav
                aria-label="Pagination de la collection"
                className="tw:mt-6 tw:flex tw:flex-wrap tw:items-center tw:justify-center tw:gap-3"
              >
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="btn btn-secondary tw:text-xs"
                >
                  ← Précédent
                </button>
                <span className="tw:text-xs tw:font-semibold tw:text-[var(--color-museum-muted)] tw:tabular-nums">
                  Page {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="btn btn-secondary tw:text-xs"
                >
                  Suivant →
                </button>
              </nav>
            )}
          </>
        )}
      </div>

      {/* Modale de fiche détaillée + défausse */}
      {selectedCard && (
        <div
          className="tw:fixed tw:inset-0 tw:z-50 tw:flex tw:items-center tw:justify-center tw:overflow-y-auto tw:bg-black/75 tw:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Détails de la carte ${selectedCard.nom}`}
          onClick={() => setSelectedCard(null)}
        >
          <div
            ref={cardModalRef}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            className="museum-panel tw:my-auto tw:w-full tw:max-w-md tw:p-5 tw:focus:outline-none"
          >
            <div className="tw:mb-3 tw:flex tw:items-center tw:justify-between">
              <span className="tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-muted)]">
                {selectedCopies > 1
                  ? `${selectedCopies} exemplaires possédés (dont ${selectedCopies - 1} doublon${selectedCopies - 1 > 1 ? "s" : ""})`
                  : selectedCopies === 1
                    ? "1 exemplaire possédé"
                    : "Carte non découverte"}
              </span>
              <button
                type="button"
                onClick={() => setSelectedCard(null)}
                aria-label="Fermer la fiche"
                className="btn btn-ghost tw:min-h-8 tw:px-2.5 tw:py-1 tw:text-xs"
              >
                ✕
              </button>
            </div>

            <MuseumCard
              card={selectedCard}
              copies={selectedCopies > 0 ? selectedCopies : undefined}
            />

            {selectedCopies > 0 && (
              <div className="tw:mt-4 tw:rounded-xl tw:border tw:border-[var(--color-museum-crimson)]/40 tw:bg-[var(--color-museum-crimson)]/10 tw:p-4">
                <p className="tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-white">
                  Se débarrasser de cette carte
                </p>
                <p className="tw:mt-1 tw:text-xs tw:text-[var(--color-museum-muted)]">
                  {selectedCopies > 1 ? `Les ${selectedCopies} exemplaires sont jetés` : "La carte est jetée"}, sans gain de
                  coins. Elle disparaît de votre album jusqu&apos;à ce que vous la tiriez à nouveau.
                </p>
                {confirmThrowAway ? (
                  <div className="tw:mt-3 tw:flex tw:flex-wrap tw:gap-2" role="group" aria-label="Confirmer la suppression de la carte">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => void handleThrowAway()}
                      className="btn tw:flex-1 tw:border tw:border-red-400 tw:bg-red-600 tw:text-xs tw:text-white tw:hover:bg-red-500"
                    >
                      Oui, jeter « {selectedCard.nom} »
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmThrowAway(false)}
                      className="btn btn-secondary tw:text-xs"
                    >
                      Annuler
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => setConfirmThrowAway(true)}
                    className="btn btn-secondary tw:mt-3 tw:w-full tw:text-xs"
                  >
                    🗑️ Jeter cette carte
                  </button>
                )}
              </div>
            )}

            {selectedCopies > 0 ? (
              <div className="tw:mt-4 tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/80 tw:p-4">
                <div className="tw:flex tw:items-center tw:justify-between tw:gap-2">
                  <p className="tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-white">
                    Défausser contre des coins
                  </p>
                  <label className="tw:flex tw:cursor-pointer tw:items-center tw:gap-1.5 tw:text-xs tw:text-[var(--color-museum-muted)]">
                    <input
                      type="checkbox"
                      className="form-checkbox"
                      checked={keepOne}
                      onChange={(e) => {
                        const nextKeep = e.target.checked;
                        setKeepOne(nextKeep);
                        const nextMax = discardableCopies(profile, selectedCard.id, {
                          keepOne: nextKeep,
                        });
                        setDiscardCount(Math.max(1, Math.min(discardCount, nextMax || 1)));
                      }}
                    />
                    Garder 1 exemplaire
                  </label>
                </div>

                {maxDiscard > 0 ? (
                  <div className="tw:mt-3 tw:space-y-2.5">
                    <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2.5">
                      <label htmlFor="discard-qty" className="tw:sr-only">
                        Quantité à défausser
                      </label>
                      <input
                        id="discard-qty"
                        type="number"
                        min={1}
                        max={maxDiscard}
                        value={safeDiscardCount}
                        onChange={(e) =>
                          setDiscardCount(
                            Math.max(1, Math.min(maxDiscard, Number(e.target.value) || 1)),
                          )
                        }
                        className="form-input tw:w-20"
                      />
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void handleDiscardSelected(safeDiscardCount)}
                        className="btn btn-primary tw:flex-1 tw:text-xs"
                      >
                        Défausser (+{discardValue(selectedCard.id, safeDiscardCount)} coins)
                      </button>
                    </div>
                    {maxDiscard > 1 && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void handleDiscardSelected(maxDiscard)}
                        className="btn btn-secondary tw:w-full tw:text-xs"
                      >
                        Défausser les {maxDiscard} exemplaires (+{discardValue(selectedCard.id, maxDiscard)} coins)
                      </button>
                    )}
                  </div>
                ) : (
                  <p className="tw:mt-2 tw:text-xs tw:text-[var(--color-museum-muted)]">
                    Vous n&apos;avez qu&apos;un seul exemplaire. Décochez « Garder 1 exemplaire » pour
                    le défausser.
                  </p>
                )}
              </div>
            ) : (
              <p className="tw:mt-4 tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/80 tw:p-3 tw:text-center tw:text-xs tw:text-[var(--color-museum-muted)]">
                {selectedCard.casinoExclusive
                  ? `Obtenez cette carte unique en jouant à : ${CASINO_LABELS[selectedCard.casinoExclusive]}.`
                  : "Tirez des packs au Gacha ou jouez au Casino pour découvrir cette carte."}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
