import { useEffect, useState, type ReactNode } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { PROFILE_UPDATED_EVENT } from "../components/Header";
import CardPreview from "../components/CardPreview";
import {
  RARITY_TOTAL_COUNTS,
  SHOWCASE_CARDS,
  TIMELINE_CARDS,
  TOTAL_CARDS_COUNT,
} from "../data/catalogMeta";
import { RARITIES, RARITY_IDS } from "../data/rarities";
import { CATEGORIES } from "../data/types";
import {
  collectionStats,
  formatCoins,
  GACHA_CARDS_PER_PULL,
  GACHA_MAX_PULLS,
  STARTING_COINS,
  type Profile,
} from "../store/profile";
import { getCurrentProfile } from "../store/profileRepo";

const CATEGORY_COUNT = Object.keys(CATEGORIES).length;
const SHOWCASE = SHOWCASE_CARDS;
const TIMELINE = TIMELINE_CARDS;

const FEATURES = [
  {
    icon: "🎴",
    titre: "Tirage gratuit",
    texte: `Ouvrez des packs de ${GACHA_CARDS_PER_PULL} cartes (jusqu'à ${GACHA_MAX_PULLS} tirages en réserve, +1 rechargé toutes les 10 minutes).`,
    to: "/gacha",
    cta: "Aller au gacha",
  },
  {
    icon: "🎰",
    titre: "Casino 3D",
    texte: "Défaussez vos doublons contre des coins, puis misez-les à la machine à sous et à la roulette pour décrocher des cartes rares.",
    to: "/casino",
    cta: "Aller au casino",
  },
  {
    icon: "🏛️",
    titre: "Votre collection",
    texte: `Complétez l'album du musée : ${TOTAL_CARDS_COUNT.toLocaleString("fr-FR")} cartes à découvrir, de 2006 à 2046, réparties en ${CATEGORY_COUNT} galeries.`,
    to: "/collection",
    cta: "Voir ma collection",
  },
];

const STEPS = [
  { titre: "Créez votre compte", texte: `Inscrivez-vous gratuitement en quelques secondes : vous démarrez aussitôt avec ${STARTING_COINS} coins offerts.` },
  { titre: "Tirez 5 cartes", texte: "Le tirage se recharge à +1 toutes les 10 minutes (max 10). Chaque carte raconte une invention, une découverte ou un exploit." },
  { titre: "Échangez vos doublons", texte: "Chaque doublon défaussé rapporte des coins, selon sa rareté." },
  { titre: "Complétez le musée", texte: "Utilisez vos coins au casino pour remporter plus de coins et les pièces manquantes de votre collection." },
];

function useCurrentProfile() {
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const current = await getCurrentProfile();
      if (active) setProfile(current);
    };
    void load();
    window.addEventListener("storage", load);
    window.addEventListener(PROFILE_UPDATED_EVENT, load);
    return () => {
      active = false;
      window.removeEventListener("storage", load);
      window.removeEventListener(PROFILE_UPDATED_EVENT, load);
    };
  }, []);

  return profile;
}

function HeroActions({ profile }: { profile: Profile | null }) {
  if (!profile) {
    return (
      <div className="tw:mt-8 tw:flex tw:flex-wrap tw:gap-3">
        <Link to="/login" className="btn btn-primary tw:px-6">
          Entrer au musée
        </Link>
        <a href="#concept" className="btn btn-secondary tw:px-6">
          Découvrir le concept
        </a>
      </div>
    );
  }

  const stats = collectionStats(profile, TOTAL_CARDS_COUNT);
  return (
    <div className="tw:mt-8">
      <p className="tw:text-sm tw:text-[var(--color-museum-muted)]">
        Bon retour, <strong className="tw:text-white">{profile.pseudo}</strong> :{" "}
        <span className="tw:tabular-nums">{stats.decouvertes} / {stats.total}</span> cartes découvertes,{" "}
        <span className="tw:tabular-nums">{formatCoins(profile.coins)}</span> coins.
      </p>
      <div className="tw:mt-4 tw:flex tw:flex-wrap tw:gap-3">
        <Link to="/gacha" className="btn btn-primary tw:px-6">
          🎴 Tirage gratuit
        </Link>
        <Link to="/casino" className="btn btn-secondary">
          🎰 Casino
        </Link>
        <Link to="/collection" className="btn btn-secondary">
          🏛️ Collection
        </Link>
      </div>
    </div>
  );
}

function SectionTitle({ id, eyebrow, titre, children }: { id: string; eyebrow: string; titre: string; children?: ReactNode }) {
  return (
    <div className="tw:max-w-2xl">
      <p className="tw:text-xs tw:font-bold tw:uppercase tw:tracking-widest tw:text-[var(--color-museum-accent-light)]">{eyebrow}</p>
      <h2 id={id} className="tw:mt-2 tw:text-2xl tw:font-extrabold tw:text-white tw:sm:text-3xl">
        {titre}
      </h2>
      {children && <p className="tw:mt-3 tw:text-[var(--color-museum-muted)]">{children}</p>}
    </div>
  );
}

export default function Home() {
  const profile = useCurrentProfile();

  return (
    <>
      <Helmet>
        <title>Musée des réussites de l&apos;Humanité — Les castordevs</title>
        <meta
          name="description"
          content="Collectionnez les grandes réussites de l'Humanité (2006–2046) sous forme de cartes : tirage gratuit, machine à sous et album du musée."
        />
      </Helmet>

      {/* ——— Hero ——— */}
      <section aria-labelledby="hero-title" className="page-container tw:grid tw:items-center tw:gap-12 tw:lg:grid-cols-2">
        <div>
          <p className="tw:inline-flex tw:items-center tw:gap-2 tw:rounded-full tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-surface)] tw:px-3 tw:py-1 tw:text-xs tw:font-semibold tw:text-[var(--color-museum-muted)]">
            <span aria-hidden="true">✦</span> Nuit de l&apos;Info 2026 · 2006–2046
          </p>
          <h1 id="hero-title" className="tw:mt-5 tw:text-4xl tw:font-extrabold tw:leading-tight tw:text-white tw:sm:text-5xl">
            Le Musée des réussites de l&apos;Humanité,{" "}
            <span className="tw:text-[var(--color-museum-accent-light)]">une carte à la fois.</span>
          </h1>
          <p className="tw:mt-5 tw:max-w-xl tw:text-lg tw:text-[var(--color-museum-muted)]">
            Inventions, découvertes, exploits : quarante ans de progrès humain se collectionnent ici. Tirez des cartes, tentez
            votre chance à la machine à sous et remplissez les galeries de votre musée.
          </p>
          <HeroActions profile={profile} />
        </div>

        {/* Vitrine : trois cartes en éventail (décoratif, détaillé plus bas) */}
        <div className="tw:relative tw:mx-auto tw:hidden tw:h-[26rem] tw:w-full tw:max-w-md tw:sm:block" aria-hidden="true">
          {SHOWCASE.map((card, i) => (
            <div
              key={card.id}
              className="tw:absolute tw:left-1/2 tw:top-1/2 tw:w-56"
              style={{
                transform: `translate(-50%, -50%) translateX(${(i - 1) * 7.5}rem) rotate(${(i - 1) * 9}deg) translateY(${i === 1 ? -1 : 0.75}rem)`,
                zIndex: i === 1 ? 2 : 1,
              }}
            >
              <CardPreview card={card} compact />
            </div>
          ))}
        </div>
      </section>

      {/* ——— Fonctionnalités ——— */}
      <section aria-labelledby="concept" className="page-container">
        <SectionTitle id="concept" eyebrow="Le concept" titre="Trois façons d'agrandir votre musée">
          Un gacha de cartes inspiré de Wikimaster, un casino qui recycle vos doublons, et un album à compléter. Le tout est
          gratuit et fictif : aucun argent réel n'est en jeu.
        </SectionTitle>
        <ul className="tw:mt-8 tw:grid tw:list-none tw:gap-5 tw:p-0 tw:md:grid-cols-3">
          {FEATURES.map((f) => (
            <li key={f.to} className="museum-panel tw:flex tw:flex-col tw:p-6">
              <span className="tw:text-3xl" aria-hidden="true">
                {f.icon}
              </span>
              <h3 className="tw:mt-4 tw:text-lg tw:font-bold tw:text-white">{f.titre}</h3>
              <p className="tw:mt-2 tw:flex-grow tw:text-sm tw:leading-relaxed tw:text-[var(--color-museum-muted)]">{f.texte}</p>
              <Link
                to={profile ? f.to : "/login"}
                state={profile ? undefined : { from: f.to }}
                className="tw:mt-5 tw:inline-flex tw:items-center tw:gap-1 tw:text-sm tw:font-semibold tw:text-[var(--color-museum-accent-light)] tw:no-underline tw:hover:underline"
              >
                {profile ? f.cta : "Se connecter pour jouer"} <span aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ——— Comment ça marche ——— */}
      <section aria-labelledby="etapes" className="page-container">
        <SectionTitle id="etapes" eyebrow="Mode d'emploi" titre="Comment ça marche ?" />
        <ol className="tw:mt-8 tw:grid tw:list-none tw:gap-5 tw:p-0 tw:sm:grid-cols-2 tw:lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.titre} className="tw:border-l-2 tw:border-[var(--color-museum-accent)] tw:pl-4">
              <p className="tw:text-sm tw:font-bold tw:tabular-nums tw:text-[var(--color-museum-accent-light)]">Étape {i + 1}</p>
              <h3 className="tw:mt-1 tw:font-bold tw:text-white">{s.titre}</h3>
              <p className="tw:mt-1 tw:text-sm tw:leading-relaxed tw:text-[var(--color-museum-muted)]">{s.texte}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ——— Frise ——— */}
      <section aria-labelledby="frise" className="page-container">
        <SectionTitle id="frise" eyebrow="Aperçu des galeries" titre="Quarante ans de réussites">
          Les cartes jusqu&apos;en 2026 racontent des événements réels. Au-delà, les cartes « prospectives » imaginent ce que
          l&apos;avenir pourrait nous réserver.
        </SectionTitle>
        <ol className="tw:mt-8 tw:grid tw:list-none tw:gap-5 tw:p-0 tw:sm:grid-cols-2 tw:lg:grid-cols-3">
          {TIMELINE.map((card) => (
            <li key={card.id}>
              <CardPreview card={card} />
            </li>
          ))}
        </ol>
      </section>

      {/* ——— Raretés & transparence ——— */}
      <section aria-labelledby="raretes" className="page-container">
        <div className="museum-panel tw:p-6 tw:sm:p-8">
          <SectionTitle id="raretes" eyebrow="Transparence" titre="Raretés et chances de tirage">
            Les probabilités sont affichées avant de jouer. Ce tableau correspond au tirage gratuit ; le casino a sa propre
            table, présentée sur sa page.
          </SectionTitle>
          <div className="tw:mt-6 tw:overflow-x-auto">
            <table className="tw:w-full tw:min-w-[28rem] tw:text-left tw:text-sm">
              <caption className="tw:sr-only">Raretés, chances de tirage gratuit et valeur de défausse</caption>
              <thead>
                <tr className="tw:border-b tw:border-[var(--color-museum-border)] tw:text-[var(--color-museum-muted)]">
                  <th scope="col" className="tw:py-2 tw:pr-4 tw:font-semibold">Rareté</th>
                  <th scope="col" className="tw:py-2 tw:pr-4 tw:font-semibold">Chance au tirage</th>
                  <th scope="col" className="tw:py-2 tw:pr-4 tw:font-semibold">Coins à la défausse</th>
                  <th scope="col" className="tw:py-2 tw:font-semibold">Cartes</th>
                </tr>
              </thead>
              <tbody>
                {RARITY_IDS.map((id) => (
                  <tr key={id} className="tw:border-b tw:border-[var(--color-museum-border)]/50">
                    <th scope="row" className="tw:py-3 tw:pr-4 tw:font-normal">
                      <span className={`rarity-badge rarity-${id}`}>{RARITIES[id].label}</span>
                    </th>
                    <td className="tw:py-3 tw:pr-4 tw:tabular-nums tw:text-white">
                      {(RARITIES[id].tauxGacha * 100).toLocaleString("fr-FR")} %
                    </td>
                    <td className="tw:py-3 tw:pr-4 tw:tabular-nums tw:text-white">{RARITIES[id].valeurCoinsDefausse} coins</td>
                    <td className="tw:py-3 tw:tabular-nums tw:text-white">{RARITY_TOTAL_COUNTS[id]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ——— Sobriété numérique & mémoire ——— */}
      <section aria-labelledby="sobriete" className="page-container">
        <div className="museum-panel tw:p-6 tw:sm:p-8">
          <SectionTitle
            id="sobriete"
            eyebrow="GreenSkill & Le dRAMe de la pénurie"
            titre="Pensé pour économiser la mémoire vive et le réseau"
          >
            À l&apos;heure de la pénurie de mémoire (DRAM) et de l&apos;obsolescence matérielle, chaque mégaoctet compte :
            le musée applique une sobriété technique mesurable pour rester fluide même sur des machines modestes.
          </SectionTitle>
          <ul className="tw:mt-6 tw:grid tw:list-none tw:gap-4 tw:p-0 tw:sm:grid-cols-2 lg:tw:grid-cols-4">
            <li className="tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/60 tw:p-4">
              <p className="tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-emerald)]">
                Catalogue fragmenté
              </p>
              <p className="tw:mt-1.5 tw:text-xs tw:leading-relaxed tw:text-[var(--color-museum-muted)]">
                Les {TOTAL_CARDS_COUNT.toLocaleString("fr-FR")} cartes (4,76 Mo) sont découpées en 13 galeries chargées
                paresseusement : l&apos;accueil n&apos;en télécharge ni n&apos;en stocke aucune en RAM.
              </p>
            </li>
            <li className="tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/60 tw:p-4">
              <p className="tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-emerald)]">
                DOM &amp; WebGL nettoyés
              </p>
              <p className="tw:mt-1.5 tw:text-xs tw:leading-relaxed tw:text-[var(--color-museum-muted)]">
                Pagination stricte (48 cartes/page) et libération explicite des géométries, textures et du moteur Three.js
                dès que vous quittez le Casino 3D.
              </p>
            </li>
            <li className="tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/60 tw:p-4">
              <p className="tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-emerald)]">
                Zéro fichier audio
              </p>
              <p className="tw:mt-1.5 tw:text-xs tw:leading-relaxed tw:text-[var(--color-museum-muted)]">
                Tous les sons (rouleaux, cartes, fanfares) sont synthétisés à la volée via la Web Audio API et les images
                d&apos;Henri pèsent quelques kilo-octets en WebP.
              </p>
            </li>
            <li className="tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/60 tw:p-4">
              <p className="tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-emerald)]">
                Minuteurs en veille
              </p>
              <p className="tw:mt-1.5 tw:text-xs tw:leading-relaxed tw:text-[var(--color-museum-muted)]">
                Aucune boucle inutile en arrière-plan : les compteurs s&apos;arrêtent quand la réserve est pleine ou
                lorsque l&apos;onglet est masqué.
              </p>
            </li>
          </ul>
        </div>
      </section>

      {/* ——— Appel final ——— */}
      <section aria-labelledby="cta-final" className="page-container tw:pb-16 tw:text-center">
        <h2 id="cta-final" className="tw:text-2xl tw:font-extrabold tw:text-white tw:sm:text-3xl">
          {profile ? "Votre prochain tirage vous attend" : "Prêt à ouvrir les portes du musée ?"}
        </h2>
        <p className="tw:mx-auto tw:mt-3 tw:max-w-xl tw:text-[var(--color-museum-muted)]">
          Jeu gratuit et fictif, sans publicité ni traceur. Votre collection est sauvegardée en base de données, et vous pouvez
          supprimer votre profil à tout moment depuis les{" "}
          <Link to="/confidentialite#droits" className="tw:text-[var(--color-museum-accent-light)]">
            mentions légales
          </Link>
          .
        </p>
        <div className="tw:mt-6 tw:flex tw:justify-center">
          <Link
            to={profile ? "/gacha" : "/login"}
            state={profile ? undefined : { from: "/gacha" }}
            className="btn btn-primary tw:px-8"
          >
            {profile ? "Tirer une carte" : "Créer mon profil"}
          </Link>
        </div>
      </section>
    </>
  );
}
