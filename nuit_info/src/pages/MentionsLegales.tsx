import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { PROFILE_UPDATED_EVENT } from "../components/Header";
import { CARDS } from "../data/cards";
import { RARITIES, RARITY_IDS } from "../data/rarities";
import { collectionStats, type Profile } from "../store/profile";
import { deleteProfile, getCurrentProfile } from "../store/profileRepo";

const SUMMARY_LINKS = [
  { id: "editeur", label: "1. Éditeur & Cadre du projet" },
  { id: "hebergement", label: "2. Hébergement & Infrastructure" },
  { id: "donnees", label: "3. Données personnelles & Stockage local" },
  { id: "cookies", label: "4. Cookies, traceurs & Mesure d'audience" },
  { id: "jeu-responsable", label: "5. Mécaniques Gacha, Casino & Probabilités" },
  { id: "propriete", label: "6. Propriété intellectuelle & Licences" },
  { id: "accessibilite", label: "7. Accessibilité & Éco-conception" },
];

export default function MentionsLegales() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletedMessage, setDeletedMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      const current = await getCurrentProfile();
      if (active) setProfile(current);
    };

    void loadProfile();

    const handleSync = () => {
      void loadProfile();
    };

    window.addEventListener("storage", handleSync);
    window.addEventListener(PROFILE_UPDATED_EVENT, handleSync);

    return () => {
      active = false;
      window.removeEventListener("storage", handleSync);
      window.removeEventListener(PROFILE_UPDATED_EVENT, handleSync);
    };
  }, []);

  const handleDeleteLocalData = async () => {
    if (!profile) return;
    const deletedPseudo = profile.pseudo;
    await deleteProfile(profile.id);
    setProfile(null);
    setConfirmDelete(false);
    setDeletedMessage(
      `Le profil « ${deletedPseudo} » et ses données locales ont été supprimés de ce navigateur.`
    );
    window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
  };

  const stats = profile ? collectionStats(profile, CARDS.length) : null;

  return (
    <>
      <Helmet>
        <title>Mentions légales &amp; Confidentialité — Musée des réussites de l&apos;Humanité</title>
        <meta
          name="description"
          content="Mentions légales, transparence sur le stockage local, politique de confidentialité et probabilités du projet Musée des réussites de l'Humanité (Les castordevs, Nuit de l'Info 2026)."
        />
      </Helmet>

      <div className="page-container">
        {/* En-tête de page */}
        <header className="tw:mb-8">
          <div className="tw:inline-flex tw:items-center tw:gap-2 tw:rounded-full tw:border tw:border-[var(--color-museum-accent-light)]/35 tw:bg-[var(--color-museum-accent)]/20 tw:px-3.5 tw:py-1 tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-accent-light)]">
            Conforme by design
          </div>
          <h1 className="page-title tw:mt-3">Mentions légales &amp; Confidentialité</h1>
          <p className="page-subtitle tw:max-w-3xl">
            Informations réglementaires, fonctionnement réel du stockage des données et engagement
            de transparence de l&apos;application{" "}
            <strong className="tw:font-semibold tw:text-white">
              Musée des réussites de l&apos;Humanité (2006–2046)
            </strong>
            .
          </p>
          <p className="tw:mt-2 tw:text-xs tw:text-[var(--color-museum-muted)]">
            Dernière mise à jour : 3 décembre 2026
          </p>
        </header>

        <div className="tw:grid tw:grid-cols-1 tw:gap-8 tw:lg:grid-cols-12">
          {/* Sommaire latéral */}
          <aside className="tw:lg:col-span-4">
            <nav
              aria-label="Sommaire des mentions légales"
              className="museum-panel tw:p-5 tw:lg:sticky tw:lg:top-24"
            >
              <h2 className="tw:text-sm tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-accent-light)]">
                Sommaire
              </h2>
              <ul className="tw:mt-3 tw:list-none tw:space-y-1.5 tw:p-0">
                {SUMMARY_LINKS.map((item) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      className="tw:block tw:rounded-lg tw:px-3 tw:py-2 tw:text-sm tw:text-[var(--color-museum-muted)] tw:no-underline tw:transition-colors tw:hover:bg-white/5 tw:hover:text-white"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>

              {/* Encart synthétique de transparence */}
              <div className="tw:mt-6 tw:rounded-xl tw:border tw:border-[var(--color-museum-emerald)]/30 tw:bg-[var(--color-museum-emerald)]/10 tw:p-4">
                <p className="tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-emerald)]">
                  En bref
                </p>
                <ul className="tw:mt-2 tw:list-disc tw:space-y-1 tw:pl-4 tw:text-xs tw:text-[var(--color-museum-text)]">
                  <li>Aucun cookie publicitaire ni traceur tiers.</li>
                  <li>Aucune donnée personnelle envoyée à un serveur tiers.</li>
                  <li>Aucun argent réel : points et tirages 100 % fictifs.</li>
                </ul>
              </div>
            </nav>
          </aside>

          {/* Contenu juridique */}
          <div className="tw:space-y-6 tw:lg:col-span-8">
            {/* 1. Éditeur */}
            <section id="editeur" className="museum-panel tw:scroll-mt-24 tw:p-6">
              <h2 className="tw:text-xl tw:font-bold tw:text-white">
                1. Éditeur &amp; Cadre du projet
              </h2>
              <div className="tw:mt-4 tw:space-y-3 tw:text-sm tw:text-[var(--color-museum-muted)]">
                <p>
                  Le présent site web est conçu et édité bénévolement par l&apos;équipe{" "}
                  <strong className="tw:font-semibold tw:text-white">Les castordevs</strong> dans le
                  cadre de la{" "}
                  <strong className="tw:font-semibold tw:text-white">
                    20e édition de la Nuit de l&apos;Info
                  </strong>{" "}
                  (du 3 au 4 décembre 2026), autour du sujet national{" "}
                  <em>« Musée des réussites de l&apos;Humanité »</em>.
                </p>
                <p>
                  Il s&apos;agit d&apos;une application web à vocation exclusivement{" "}
                  <strong className="tw:font-semibold tw:text-white">
                    pédagogique, culturelle et non lucrative
                  </strong>
                  . Aucune activité commerciale, vente de biens numériques ou prestation payante
                  n&apos;est proposée.
                </p>
                <p>
                  Directeur de publication : représentation collective de l&apos;équipe{" "}
                  <strong className="tw:font-semibold tw:text-white">Les castordevs</strong> (projet
                  étudiant / hackathon Nuit de l&apos;Info 2026).
                </p>
              </div>
            </section>

            {/* 2. Hébergement */}
            <section id="hebergement" className="museum-panel tw:scroll-mt-24 tw:p-6">
              <h2 className="tw:text-xl tw:font-bold tw:text-white">
                2. Hébergement &amp; Infrastructure
              </h2>
              <div className="tw:mt-4 tw:space-y-3 tw:text-sm tw:text-[var(--color-museum-muted)]">
                <p>
                  L&apos;application est distribuée sous forme d&apos;application web statique
                  (React / Vite) servie par un serveur HTTP (Nginx dans un conteneur Docker ou
                  serveur local de développement).
                </p>
                <p>
                  L&apos;authentification et la persistance des profils de jeu s&apos;appuient sur{" "}
                  <strong className="tw:font-semibold tw:text-white">
                    Firebase Authentication et Cloud Firestore (Google)
                  </strong>
                  , complétés par un cache technique dans votre navigateur.
                </p>
              </div>
            </section>

            {/* 3. Données personnelles & Base de données */}
            <section id="donnees" className="museum-panel tw:scroll-mt-24 tw:p-6">
              <h2 className="tw:text-xl tw:font-bold tw:text-white">
                3. Données personnelles &amp; Stockage (RGPD)
              </h2>
              <div className="tw:mt-4 tw:space-y-3 tw:text-sm tw:text-[var(--color-museum-muted)]">
                <p>
                  Conformément au Règlement Général sur la Protection des Données (RGPD) et au
                  principe de minimisation des données (<em>privacy by design</em>), seules les
                  données strictement nécessaires à votre compte et au jeu sont enregistrées :
                </p>
                <ul className="tw:list-disc tw:space-y-1.5 tw:pl-5">
                  <li>
                    <strong className="tw:font-semibold tw:text-white">Firebase Authentication</strong>{" "}
                    : adresse e-mail et identifiant unique (<code className="tw:text-white">uid</code>)
                    gérés pour la connexion et la sécurité de votre session (jetons conservés en
                    IndexedDB ou en session d&apos;onglet).
                  </li>
                  <li>
                    <strong className="tw:font-semibold tw:text-white">Cloud Firestore</strong>{" "}
                    (<code className="tw:text-white">users/&#123;uid&#125;</code>,{" "}
                    <code className="tw:text-white">collections/&#123;uid&#125;</code> et référentiel{" "}
                    <code className="tw:text-white">cards/&#123;cardId&#125;</code> en Base64) et cache{" "}
                    <code className="tw:text-white">castordevs:v1:profiles</code> : pseudonyme
                    choisi (3 à 20 caractères), solde de points virtuels, horodatage du dernier
                    tirage gratuit gacha, collection de cartes et date de création du profil.
                  </li>
                </ul>
                <p>
                  <strong className="tw:font-semibold tw:text-white">Base légale &amp; durée de conservation :</strong>{" "}
                  ces données reposent sur votre consentement lors de la création de compte et
                  restent conservées tant que vous ne les supprimez pas. Aucune donnée n&apos;est
                  vendue ou utilisée à des fins publicitaires.
                </p>
              </div>

              {/* Outil direct d'exercice du droit à l'effacement */}
              <div className="tw:mt-5 tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/80 tw:p-4">
                <h3 className="tw:text-sm tw:font-bold tw:text-white">
                  Exercer votre droit d&apos;accès et d&apos;effacement
                </h3>

                {deletedMessage && (
                  <p
                    role="status"
                    className="tw:mt-3 tw:rounded-lg tw:border tw:border-[var(--color-museum-emerald)]/40 tw:bg-[var(--color-museum-emerald)]/10 tw:p-3 tw:text-sm tw:text-[var(--color-museum-emerald)]"
                  >
                    {deletedMessage}
                  </p>
                )}

                {profile && stats ? (
                  <div className="tw:mt-3 tw:space-y-3 tw:text-sm">
                    <p className="tw:text-[var(--color-museum-muted)]">
                      Profil actif détecté :{" "}
                      <strong className="tw:text-white">{profile.pseudo}</strong> ·{" "}
                      <span className="tw:text-[var(--color-museum-accent-light)]">
                        {profile.points} pts
                      </span>{" "}
                      · {stats.decouvertes}/{stats.total} cartes découvertes ({stats.doublons}{" "}
                      doublon{stats.doublons > 1 ? "s" : ""}).
                    </p>

                    {!confirmDelete ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="btn btn-danger"
                      >
                        Supprimer mon profil et mes données locales
                      </button>
                    ) : (
                      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-3">
                        <button
                          type="button"
                          onClick={() => void handleDeleteLocalData()}
                          className="btn btn-danger"
                        >
                          Confirmer la suppression définitive
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="btn btn-secondary"
                        >
                          Annuler
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="tw:mt-2 tw:text-sm tw:text-[var(--color-museum-muted)]">
                    Aucun profil connecté actuellement dans ce navigateur.{" "}
                    <Link
                      to="/login"
                      className="tw:font-semibold tw:text-[var(--color-museum-accent-light)] tw:underline"
                    >
                      Se connecter ou créer un profil
                    </Link>
                    .
                  </p>
                )}
              </div>
            </section>

            {/* 4. Cookies et traceurs */}
            <section id="cookies" className="museum-panel tw:scroll-mt-24 tw:p-6">
              <h2 className="tw:text-xl tw:font-bold tw:text-white">
                4. Cookies, traceurs &amp; Mesure d&apos;audience
              </h2>
              <div className="tw:mt-4 tw:space-y-3 tw:text-sm tw:text-[var(--color-museum-muted)]">
                <p>
                  Ce site <strong className="tw:font-semibold tw:text-white">n&apos;utilise aucun cookie publicitaire</strong>,
                  aucun traceur de réseaux sociaux et aucun outil de mesure d&apos;audience ou de
                  profilage comportemental.
                </p>
                <p>
                  Le stockage local (<code className="tw:text-white">localStorage</code>) mentionné à
                  la section 3 est exclusivement technique et nécessaire au fonctionnement du service
                  demandé par l&apos;utilisateur (sauvegarde de sa session et de sa collection). À ce
                  titre, aucune bannière de consentement trompeuse (« dark pattern ») n&apos;est
                  affichée.
                </p>
              </div>
            </section>

            {/* 5. Mécaniques Gacha & Casino fictif */}
            <section id="jeu-responsable" className="museum-panel tw:scroll-mt-24 tw:p-6">
              <h2 className="tw:text-xl tw:font-bold tw:text-white">
                5. Mécaniques Gacha, Casino &amp; Probabilités transparentes
              </h2>
              <div className="tw:mt-4 tw:space-y-3 tw:text-sm tw:text-[var(--color-museum-muted)]">
                <p>
                  Bien que l&apos;application s&apos;inspire des mécaniques ludiques de{" "}
                  <em>gacha</em> et de machine à sous (« casino »),{" "}
                  <strong className="tw:font-semibold tw:text-white">
                    aucun argent réel, aucune cryptomonnaie et aucun achat intégré ne sont mis en
                    jeu
                  </strong>
                  . Les points sont exclusivement virtuels, attribués gratuitement à la création du
                  profil et obtenus par la défausse de cartes virtuelles.
                </p>
                <p>
                  Par souci de transparence, voici les taux de tirage et valeurs de défausse définis
                  dans le code source du jeu pour le gacha standard :
                </p>

                <div className="tw:overflow-x-auto tw:rounded-xl tw:border tw:border-[var(--color-museum-border)]">
                  <table className="tw:w-full tw:border-collapse tw:text-left tw:text-sm">
                    <thead className="tw:bg-[var(--color-museum-elevated)] tw:text-xs tw:uppercase tw:tracking-wider tw:text-white">
                      <tr>
                        <th scope="col" className="tw:px-4 tw:py-3">
                          Rareté
                        </th>
                        <th scope="col" className="tw:px-4 tw:py-3">
                          Probabilité (Gacha)
                        </th>
                        <th scope="col" className="tw:px-4 tw:py-3">
                          Valeur de défausse
                        </th>
                      </tr>
                    </thead>
                    <tbody className="tw:divide-y tw:divide-[var(--color-museum-border)]">
                      {RARITY_IDS.map((rarityId) => {
                        const rarity = RARITIES[rarityId];
                        return (
                          <tr key={rarityId} className="tw:bg-[var(--color-museum-bg)]/50">
                            <td className="tw:px-4 tw:py-3">
                              <span className={`rarity-badge rarity-${rarityId}`}>
                                {rarity.label}
                              </span>
                            </td>
                            <td className="tw:px-4 tw:py-3 tw:font-semibold tw:text-white">
                              {Math.round(rarity.tauxGacha * 100)} %
                            </td>
                            <td className="tw:px-4 tw:py-3 tw:text-[var(--color-museum-accent-light)]">
                              +{rarity.valeurPointsDefausse} pts
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            {/* 6. Propriété intellectuelle */}
            <section id="propriete" className="museum-panel tw:scroll-mt-24 tw:p-6">
              <h2 className="tw:text-xl tw:font-bold tw:text-white">
                6. Propriété intellectuelle &amp; Licences
              </h2>
              <div className="tw:mt-4 tw:space-y-3 tw:text-sm tw:text-[var(--color-museum-muted)]">
                <p>
                  Les textes de présentation et l&apos;interface du site sont réalisés par
                  l&apos;équipe <strong className="tw:font-semibold tw:text-white">Les castordevs</strong>{" "}
                  pour la Nuit de l&apos;Info 2026. Les cartes datées après décembre 2026
                  correspondent à des scénarios fictifs et prospectifs explicitement signalés comme
                  tels dans le catalogue.
                </p>
                <p>
                  La typographie{" "}
                  <strong className="tw:font-semibold tw:text-white">Montserrat</strong> est
                  auto-hébergée localement sous licence{" "}
                  <strong className="tw:font-semibold tw:text-white">
                    SIL Open Font License 1.1 (OFL)
                  </strong>
                  , sans appel à des serveurs de polices externes.
                </p>
              </div>
            </section>

            {/* 7. Accessibilité & Éco-conception */}
            <section id="accessibilite" className="museum-panel tw:scroll-mt-24 tw:p-6">
              <h2 className="tw:text-xl tw:font-bold tw:text-white">
                7. Accessibilité &amp; Éco-conception
              </h2>
              <div className="tw:mt-4 tw:space-y-3 tw:text-sm tw:text-[var(--color-museum-muted)]">
                <p>
                  Ce projet intègre une démarche d&apos;accessibilité numérique (navigation complète
                  au clavier, lien d&apos;évitement vers le contenu principal, contrastes vérifiés,
                  attributs ARIA et prise en charge de{" "}
                  <code className="tw:text-white">prefers-reduced-motion</code>).
                </p>
                <p>
                  Dans une logique de sobriété logicielle et matérielle (défis <em>GreenSkill</em>{" "}
                  et <em>Le dRAMe de la pénurie</em>), l&apos;application privilégie le chargement
                  paresseux des pages (<em>lazy loading</em>), des icônes vectorielles inline et
                  l&apos;absence de scripts tiers lourds.
                </p>
              </div>
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
