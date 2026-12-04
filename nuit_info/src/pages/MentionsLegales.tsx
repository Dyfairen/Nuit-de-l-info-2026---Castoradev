// Mentions légales (art. 6-III de la loi n° 2004-575 du 21 juin 2004 pour la confiance dans l'économie
// numérique, LCEN) : qui édite le site, qui l'héberge, comment nous joindre.
// Les données personnelles sont traitées dans la page /confidentialite.

import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { Fill, LegalSection, LegalSummary } from "../components/legal/LegalBits";
import { CASINO_EXCLUSIVE_CARDS, TOTAL_CARDS_COUNT } from "../data/catalogMeta";
import { RARITIES, RARITY_IDS } from "../data/rarities";
import { DATA_PROCESSOR, PUBLISHER, SITE, siteUrl, WEB_HOST } from "../data/siteInfo";
import { GACHA_CARDS_PER_PULL, GACHA_MAX_PULLS, STARTING_COINS } from "../store/profile";

const SUMMARY_LINKS = [
  { id: "editeur", label: "1. Éditeur du site" },
  { id: "hebergement", label: "2. Hébergement" },
  { id: "donnees", label: "3. Données personnelles & cookies" },
  { id: "jeu-responsable", label: "4. Gacha, casino & probabilités" },
  { id: "propriete", label: "5. Propriété intellectuelle" },
  { id: "accessibilite", label: "6. Accessibilité & éco-conception" },
];

export default function MentionsLegales() {
  return (
    <>
      <Helmet>
        <title>Mentions légales — {SITE.name}</title>
        <meta
          name="description"
          content="Mentions légales du Musée des réussites de l'Humanité : éditeur, directeur de la publication, hébergeur, propriété intellectuelle et probabilités du jeu."
        />
      </Helmet>

      <div className="page-container">
        <header className="tw:mb-8">
          <div className="tw:inline-flex tw:items-center tw:gap-2 tw:rounded-full tw:border tw:border-[var(--color-museum-accent-light)]/35 tw:bg-[var(--color-museum-accent)]/20 tw:px-3.5 tw:py-1 tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-accent-light)]">
            Conforme by design
          </div>
          <h1 className="page-title tw:mt-3">Mentions légales</h1>
          <p className="page-subtitle tw:max-w-3xl">
            Informations exigées par la loi pour la confiance dans l&apos;économie numérique (LCEN, art. 6-III) pour le
            site <strong className="tw:font-semibold tw:text-white">{SITE.name}</strong> ({SITE.brand}), accessible à
            l&apos;adresse <strong className="tw:font-semibold tw:text-white">{siteUrl()}</strong>.
          </p>
          <p className="tw:mt-2 tw:text-xs tw:text-[var(--color-museum-muted)]">Dernière mise à jour : {SITE.lastUpdate}</p>
        </header>

        <div className="tw:grid tw:grid-cols-1 tw:gap-8 tw:lg:grid-cols-12">
          <aside className="tw:space-y-4 tw:lg:col-span-4">
            <LegalSummary label="Sommaire des mentions légales" links={SUMMARY_LINKS} />
          </aside>

          <div className="tw:space-y-6 tw:lg:col-span-8">
            <LegalSection id="editeur" title="1. Éditeur du site">
              <ul className="tw:list-none tw:space-y-1.5 tw:p-0">
                <li>
                  Éditeur : <Fill value={PUBLISHER.name} />
                </li>
                <li>Statut : {PUBLISHER.status}</li>
                <li>
                  Membres de l&apos;équipe : <Fill value={PUBLISHER.members} />
                </li>
                <li>
                  Établissement : <Fill value={PUBLISHER.school} />
                </li>
                <li>
                  Directeur de la publication (art. 6-III LCEN) : <Fill value={PUBLISHER.publicationDirector} />
                </li>
                <li>
                  Contact :{" "}
                  <a
                    href={`mailto:${PUBLISHER.contactEmail}`}
                    className="tw:font-semibold tw:text-white tw:underline"
                  >
                    {PUBLISHER.contactEmail}
                  </a>
                </li>
              </ul>
              <p>
                Site réalisé pendant la 20e édition de la Nuit de l&apos;Info (3 et 4 décembre 2026), sur le sujet
                national « Musée des réussites de l&apos;Humanité ». Projet pédagogique, gratuit, sans publicité ni
                activité commerciale.
              </p>
            </LegalSection>

            <LegalSection id="hebergement" title="2. Hébergement">
              <p>
                <strong className="tw:text-white">Pages du site (déploiement public GitHub Pages)</strong> :
              </p>
              <ul className="tw:list-none tw:space-y-1.5 tw:p-0">
                <li>
                  <Fill value={WEB_HOST.name} />
                </li>
                <li>
                  <Fill value={WEB_HOST.address} />
                </li>
                <li>
                  Téléphone : <Fill value={WEB_HOST.phone} /> ·{" "}
                  <a href={WEB_HOST.privacyUrl} target="_blank" rel="noopener noreferrer">
                    Politique de confidentialité GitHub
                  </a>
                </li>
              </ul>
              <p>
                <strong className="tw:text-white">Comptes et base de données</strong> (Firebase Authentication et Cloud
                Firestore) : {DATA_PROCESSOR.name}, {DATA_PROCESSOR.address}, tél. {DATA_PROCESSOR.phone}. En cas de
                déploiement auto-hébergé via le conteneur Docker du dépôt (<code className="tw:text-white">Dockerfile</code>),
                les fichiers statiques sont servis directement par l&apos;infrastructure de l&apos;exploitant sans tiers
                supplémentaire.
              </p>
            </LegalSection>

            <LegalSection id="donnees" title="3. Données personnelles & cookies">
              <p>
                Le site <strong className="tw:text-white">ne dépose aucun cookie</strong> et ne charge aucun script ni
                traceur publicitaire ou de réseau social : les boutons de partage sont de simples liens et les photos des
                cartes (Wikimedia Commons) sont demandées sans cookie ni référent (<code className="tw:text-white">crossorigin=&quot;anonymous&quot;</code>,{" "}
                <code className="tw:text-white">referrerpolicy=&quot;no-referrer&quot;</code>). La mesure d&apos;audience
                maison est anonyme, exemptée de consentement (art. 82 loi Informatique et Libertés) et refusable en un
                clic.
              </p>
              <p>
                Le détail complet des traitements, bases légales, durées de conservation, destinataires et vos droits
                figure dans la{" "}
                <Link to="/confidentialite" className="tw:font-semibold tw:text-[var(--color-museum-accent-light)]">
                  politique de confidentialité
                </Link>
                , qui permet aussi de supprimer votre compte et de vous opposer à la mesure d&apos;audience. Les{" "}
                <Link to="/statistiques" className="tw:font-semibold tw:text-[var(--color-museum-accent-light)]">
                  statistiques de fréquentation
                </Link>{" "}
                sont publiques.
              </p>
            </LegalSection>

            {/* 4. Mécaniques Gacha & Casino fictif */}
            <section id="jeu-responsable" className="museum-panel tw:scroll-mt-24 tw:p-6">
              <h2 className="tw:text-xl tw:font-bold tw:text-white">
                4. Mécaniques Gacha, Casino 3D &amp; Probabilités transparentes
              </h2>
              <div className="tw:mt-4 tw:space-y-4 tw:text-sm tw:text-[var(--color-museum-muted)]">
                <p>
                  Bien que l&apos;application s&apos;inspire des mécaniques ludiques de{" "}
                  <em>gacha</em> et de jeux de casino,{" "}
                  <strong className="tw:font-semibold tw:text-white">
                    aucun argent réel, aucune cryptomonnaie et aucun achat intégré ne sont mis en
                    jeu
                  </strong>
                  . Chaque joueur démarre gratuitement avec{" "}
                  <strong className="tw:text-white">{STARTING_COINS} coins virtuels</strong> et peut
                  en obtenir en défaussant des cartes depuis sa{" "}
                  <Link
                    to="/collection"
                    className="tw:font-semibold tw:text-[var(--color-museum-accent-light)] tw:underline"
                  >
                    Collection
                  </Link>{" "}
                  ou en jouant au Casino 3D.
                </p>

                <div className="tw:space-y-2 tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/60 tw:p-4">
                  <h3 className="tw:text-sm tw:font-bold tw:text-white">
                    Gacha du Musée ({GACHA_CARDS_PER_PULL} cartes par pack · réserve de {GACHA_MAX_PULLS} tirages)
                  </h3>
                  <p className="tw:text-xs tw:leading-relaxed">
                    Chaque ouverture tire {GACHA_CARDS_PER_PULL} cartes aléatoires parmi les cartes
                    du catalogue (hors cartes exclusives du Casino). La réserve maximale est de{" "}
                    {GACHA_MAX_PULLS} tirages et se recharge automatiquement au rythme de{" "}
                    <strong className="tw:text-white">+1 tirage toutes les 10 minutes</strong> sans
                    pouvoir dépasser {GACHA_MAX_PULLS}.
                  </p>
                </div>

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
                              +{rarity.valeurCoinsDefausse} coins
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="tw:space-y-2 tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/60 tw:p-4">
                  <h3 className="tw:text-sm tw:font-bold tw:text-white">
                    Casino 3D (Machine à sous, Roulette Américaine 00 &amp; Blackjack)
                  </h3>
                  <ul className="tw:list-disc tw:space-y-1.5 tw:pl-5 tw:text-xs tw:leading-relaxed">
                    <li>
                      <strong className="tw:text-white">Machine à sous &amp; Roulette 00</strong> :
                      les mises se font exclusivement en <strong className="tw:text-white">coins</strong>{" "}
                      (vos cartes ne sont jamais risquées ni perdues). Les victoires rapportent des
                      coins (jusqu&apos;à ×10 à la machine à sous et 35:1 en numéro plein à la
                      roulette) ainsi que des cartes bonus.
                    </li>
                    <li>
                      <strong className="tw:text-white">Blackjack</strong> : les mises engagent des
                      cartes sélectionnées de votre deck ; une victoire conserve votre mise et
                      attribue des cartes bonus, une égalité restitue intégralement la mise.
                    </li>
                    <li>
                      <strong className="tw:text-white">Cartes uniques exclusives &amp; transparence</strong>{" "}
                      : chaque zone permet de débloquer une carte exclusive (
                      <em>{CASINO_EXCLUSIVE_CARDS.slot.nom}</em>,{" "}
                      <em>{CASINO_EXCLUSIVE_CARDS.blackjack.nom}</em>,{" "}
                      <em>{CASINO_EXCLUSIVE_CARDS.roulette.nom}</em>). La table exacte des
                      probabilités de cartes bonus ajustée à votre mise est affichée directement
                      dans l&apos;interface de chaque jeu avant de lancer une partie.
                    </li>
                  </ul>
                </div>
              </div>
            </section>

            {/* 5. Propriété intellectuelle */}
            <section id="propriete" className="museum-panel tw:scroll-mt-24 tw:p-6">
              <h2 className="tw:text-xl tw:font-bold tw:text-white">
                5. Propriété intellectuelle &amp; Licences
              </h2>
              <div className="tw:mt-4 tw:space-y-3 tw:text-sm tw:text-[var(--color-museum-muted)]">
                <p>
                  Les textes de présentation, le code source open source (disponible sur{" "}
                  <a href={SITE.repoUrl} target="_blank" rel="noopener noreferrer">
                    GitHub
                  </a>
                  ) et l&apos;interface du site sont réalisés par l&apos;équipe{" "}
                  <strong className="tw:font-semibold tw:text-white">Les castordevs</strong> pour la Nuit de l&apos;Info
                  2026, à partir du référentiel thématique <em>Wikimaster</em>. Le catalogue rassemble{" "}
                  {TOTAL_CARDS_COUNT.toLocaleString("fr-FR")} cartes (2006–2046) réparties en 13 galeries ; les cartes
                  datées après décembre 2026 ou marquées comme prospectives correspondent à des scénarios fictifs
                  explicitement signalés comme tels.
                </p>
                <p>
                  Les illustrations photographiques associées aux fiches proviennent de Wikimedia
                  Commons et restent soumises à leurs licences libres respectives, avec repli sur
                  des icônes vectorielles inline. La typographie{" "}
                  <strong className="tw:font-semibold tw:text-white">Montserrat</strong> est
                  auto-hébergée localement sous licence{" "}
                  <strong className="tw:font-semibold tw:text-white">
                    SIL Open Font License 1.1 (OFL)
                  </strong>
                  , sans appel à des serveurs de polices externes.
                </p>
              </div>
            </section>

            {/* 6. Accessibilité & Éco-conception */}
            <section id="accessibilite" className="museum-panel tw:scroll-mt-24 tw:p-6">
              <h2 className="tw:text-xl tw:font-bold tw:text-white">
                6. Accessibilité &amp; Éco-conception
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
                  et <em>Le dRAMe de la pénurie</em>), l&apos;application applique le chargement
                  paresseux des pages (<em>lazy loading</em>), la fragmentation du catalogue en 13
                  galeries chargées à la demande, la pagination de la collection (48 cartes par page),
                  la libération explicite des ressources Three.js à la sortie du Casino 3D, les
                  compteurs temps réel conditionnels, la synthèse sonore WebAudio (zéro fichier MP3),
                  les icônes vectorielles inline et l&apos;absence totale de scripts tiers publicitaires.
                </p>
              </div>
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
