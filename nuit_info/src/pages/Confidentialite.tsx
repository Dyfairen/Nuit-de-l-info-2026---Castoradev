// Politique de confidentialité : décrit ce que CE site fait réellement des données
// (Firebase Auth, Firestore users/collections/preferences, cache local, mesure d'audience maison,
// boutons de partage sans traceur, images Wikimedia sans cookie).

import { useEffect, useState, type ReactNode } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { PROFILE_UPDATED_EVENT } from "../components/Header";
import DeleteAccountPanel from "../components/auth/DeleteAccountPanel";
import { AudienceChoice, Fill, LegalSection, LegalSummary } from "../components/legal/LegalBits";
import { AUDIENCE, CNIL, DATA_PROCESSOR, PUBLISHER, SITE, WEB_HOST } from "../data/siteInfo";
import { type Profile } from "../store/profile";
import { getCurrentProfile } from "../store/profileRepo";

const SUMMARY = [
  { id: "responsable", label: "1. Qui est responsable ?" },
  { id: "traitements", label: "2. Données, finalités et durées" },
  { id: "destinataires", label: "3. Destinataires et transferts" },
  { id: "traceurs", label: "4. Cookies et stockage local" },
  { id: "audience", label: "5. Mesure d'audience" },
  { id: "partage", label: "6. Boutons de partage" },
  { id: "securite", label: "7. Sécurité" },
  { id: "droits", label: "8. Vos droits" },
];

const th = "tw:px-3 tw:py-2 tw:text-left tw:align-top";
const td = "tw:px-3 tw:py-2 tw:align-top";

interface Row {
  cells: ReactNode[];
}

function Table({ head, rows, caption }: { head: string[]; rows: Row[]; caption: string }) {
  return (
    <div className="tw:overflow-x-auto tw:rounded-xl tw:border tw:border-[var(--color-museum-border)]">
      <table className="tw:w-full tw:border-collapse tw:text-xs">
        <caption className="tw:sr-only">{caption}</caption>
        <thead className="tw:bg-[var(--color-museum-elevated)] tw:uppercase tw:tracking-wider tw:text-white">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className={th}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="tw:divide-y tw:divide-[var(--color-museum-border)]">
          {rows.map((row, i) => (
            <tr key={i} className="tw:bg-[var(--color-museum-bg)]/50">
              {row.cells.map((cell, j) =>
                j === 0 ? (
                  <th key={j} scope="row" className={`${td} tw:font-semibold tw:text-white`}>
                    {cell}
                  </th>
                ) : (
                  <td key={j} className={td}>
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const code = (t: string) => <code className="tw:text-white">{t}</code>;

export default function Confidentialite() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletedMessage, setDeletedMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const current = await getCurrentProfile();
      if (active) setProfile(current);
    };
    void load();
    const sync = () => void load();
    window.addEventListener(PROFILE_UPDATED_EVENT, sync);
    return () => {
      active = false;
      window.removeEventListener(PROFILE_UPDATED_EVENT, sync);
    };
  }, []);

  const handleAccountDeleted = (pseudo: string) => {
    setProfile(null);
    setConfirmDelete(false);
    setDeletedMessage(
      `Le compte « ${pseudo} », sa collection, ses préférences et son cache local ont été définitivement supprimés.`,
    );
    window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
  };

  return (
    <>
      <Helmet>
        <title>Politique de confidentialité — {SITE.name}</title>
        <meta
          name="description"
          content="Quelles données le Musée des réussites de l'Humanité traite, pourquoi, combien de temps, avec qui, et comment exercer vos droits. Aucun cookie, mesure d'audience anonyme."
        />
      </Helmet>

      <div className="page-container">
        <header className="tw:mb-8">
          <div className="tw:inline-flex tw:items-center tw:gap-2 tw:rounded-full tw:border tw:border-[var(--color-museum-emerald)]/35 tw:bg-[var(--color-museum-emerald)]/15 tw:px-3.5 tw:py-1 tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-emerald)]">
            RGPD · Zéro cookie
          </div>
          <h1 className="page-title tw:mt-3">Politique de confidentialité</h1>
          <p className="page-subtitle tw:max-w-3xl">
            Ce que le <strong className="tw:text-white">{SITE.name}</strong> fait de vos données, en clair. Version
            courte : un compte de jeu (e-mail, pseudo, cartes) hébergé chez Firebase, aucun cookie, aucune publicité,
            et des statistiques de fréquentation anonymes que vous pouvez refuser en un clic.
          </p>
          <p className="tw:mt-2 tw:text-xs tw:text-[var(--color-museum-muted)]">
            Dernière mise à jour : {SITE.lastUpdate} ·{" "}
            <Link to="/mentions-legales" className="tw:text-[var(--color-museum-accent-light)]">
              Mentions légales
            </Link>
          </p>
        </header>

        <div className="tw:grid tw:grid-cols-1 tw:gap-8 tw:lg:grid-cols-12">
          <aside className="tw:lg:col-span-4">
            <LegalSummary label="Sommaire de la politique de confidentialité" links={SUMMARY} />
          </aside>

          <div className="tw:space-y-6 tw:lg:col-span-8">
            <LegalSection id="responsable" title="1. Qui est responsable de vos données ?">
              <p>
                Le responsable des traitements est l&apos;éditeur du site : <Fill value={PUBLISHER.name} />,
                représenté par <Fill value={PUBLISHER.publicationDirector} />.
              </p>
              <p>
                Contact pour toute question ou demande sur vos données : <Fill value={PUBLISHER.contactEmail} />. Nous
                répondons sous un mois au plus (art. 12 RGPD). Projet étudiant sans délégué à la protection des données
                (non obligatoire pour cette activité).
              </p>
            </LegalSection>

            <LegalSection id="traitements" title="2. Quelles données, pour quoi faire, combien de temps ?">
              <p>
                Nous ne collectons que ce dont le jeu a besoin. Aucune donnée n&apos;est vendue, utilisée pour de la
                publicité ou pour du profilage. Les comptes encore présents seront supprimés à la fermeture du prototype,
                prévue le <Fill value={SITE.closingDate} />.
              </p>
              <Table
                caption="Traitements de données du site"
                head={["Traitement", "Données", "Finalité", "Base légale", "Durée"]}
                rows={[
                  {
                    cells: [
                      "Compte joueur",
                      <>
                        E-mail, mot de passe (stocké haché par Firebase), identifiant {code("uid")}, fournisseur de
                        connexion (e-mail ou Google), dates de création et de dernière connexion
                      </>,
                      "Créer le compte, vous connecter, réinitialiser le mot de passe",
                      "Exécution du service que vous demandez (art. 6.1.b RGPD)",
                      "Jusqu'à la suppression du compte (bouton ci-dessous), au plus tard à la fermeture du prototype",
                    ],
                  },
                  {
                    cells: [
                      <>Profil de jeu {code("users/{uid}")}</>,
                      "Pseudonyme, rôle, solde de coins fictifs, réserve de tirages, dates",
                      "Faire fonctionner le gacha et le casino",
                      "Exécution du service (6.1.b)",
                      "Idem compte joueur",
                    ],
                  },
                  {
                    cells: [
                      <>Collection {code("collections/{uid}")}</>,
                      "Nombre d'exemplaires de chaque carte, statistiques de collection",
                      "Conserver votre album",
                      "Exécution du service (6.1.b)",
                      "Idem compte joueur",
                    ],
                  },
                  {
                    cells: [
                      <>Préférences {code("preferences/{uid}")}</>,
                      "Niveau de bavardage d'Henri, cartes jetées",
                      "Mémoriser vos réglages d'un appareil à l'autre",
                      "Exécution du service (6.1.b)",
                      "Idem compte joueur",
                    ],
                  },
                  {
                    cells: [
                      <>Mesure d&apos;audience {code(`${AUDIENCE.collection}/{jour}`)}</>,
                      "Aucune donnée personnelle : seulement des compteurs du jour (pages vues, visites, clics de partage)",
                      "Savoir quelles pages sont utilisées pour améliorer le site",
                      "Intérêt légitime (6.1.f), exempté de consentement (art. 82 loi Informatique et Libertés)",
                      `${AUDIENCE.retentionMonths} mois, puis suppression automatique`,
                    ],
                  },
                  {
                    cells: [
                      "Journaux du serveur web",
                      "Adresse IP, date et heure, page demandée, navigateur",
                      "Sécurité du site, diagnostic des pannes",
                      "Intérêt légitime (6.1.f) et obligation légale de conservation des données de connexion",
                      WEB_HOST.logsRetention.split(" (")[0],
                    ],
                  },
                ]}
              />
              <p>
                Aucune décision automatisée produisant des effets juridiques n&apos;est prise. Le site ne s&apos;adresse
                pas spécialement aux mineurs ; aucun argent réel n&apos;est en jeu.
              </p>
            </LegalSection>

            <LegalSection id="destinataires" title="3. Qui reçoit vos données ? Sortent-elles de l'Union européenne ?">
              <ul className="tw:list-disc tw:space-y-1.5 tw:pl-5">
                <li>
                  <strong className="tw:text-white">L&apos;équipe éditrice</strong>, uniquement pour administrer le jeu.
                </li>
                <li>
                  <strong className="tw:text-white">Sous-traitant : {DATA_PROCESSOR.name}</strong>, {DATA_PROCESSOR.address}
                  , qui héberge l&apos;authentification et la base de données (région : <Fill value={DATA_PROCESSOR.region} />
                  ). Société mère : {DATA_PROCESSOR.parent}. {DATA_PROCESSOR.transfers} Conditions :{" "}
                  <a href={DATA_PROCESSOR.terms} target="_blank" rel="noopener noreferrer">
                    Firebase Data Processing Terms
                  </a>
                  .
                </li>
                <li>
                  <strong className="tw:text-white">Hébergeur du site</strong> : <Fill value={WEB_HOST.name} /> (
                  {WEB_HOST.address}), pour la diffusion des pages et les journaux HTTP du serveur.{" "}
                  {WEB_HOST.transfers}
                </li>
                <li>
                  <strong className="tw:text-white">Google</strong>, si et seulement si vous cliquez sur « Continuer avec
                  Google » : la fenêtre de connexion est celle de Google et relève de sa propre politique.
                </li>
                <li>
                  <strong className="tw:text-white">Wikimedia Foundation</strong> (États-Unis) héberge les photos des cartes.
                  Votre navigateur les télécharge directement : Wikimedia voit donc votre adresse IP, comme pour tout
                  site web. Les images sont demandées <em>sans cookie et sans référent</em> (attributs{" "}
                  {code('crossorigin="anonymous"')} et {code('referrerpolicy="no-referrer"')}) : le cookie{" "}
                  {code("WMF-Uniq")} que Wikimedia tente de déposer est ignoré par le navigateur.
                </li>
              </ul>
            </LegalSection>

            <LegalSection id="traceurs" title="4. Cookies et stockage local : la liste complète">
              <p>
                <strong className="tw:text-white">Ce site ne dépose aucun cookie</strong>, ni à lui, ni à un tiers. Il
                n&apos;y a donc pas de bandeau : rien ne nécessite votre consentement (art. 82 loi Informatique et
                Libertés). Voici tout ce que le site enregistre dans votre navigateur, et pourquoi c&apos;est exempté :
              </p>
              <Table
                caption="Inventaire du stockage local"
                head={["Nom", "Où", "Pourquoi", "Durée", "Consentement"]}
                rows={[
                  {
                    cells: [
                      code("firebaseLocalStorageDb"),
                      "IndexedDB (ou session de l'onglet si « Rester connecté » est décoché)",
                      "Jeton de connexion Firebase : vous garder connecté",
                      "Jusqu'à la déconnexion",
                      "Non requis : strictement nécessaire au service demandé",
                    ],
                  },
                  {
                    cells: [
                      code("firebase-heartbeat-database"),
                      "IndexedDB (créé par le kit Firebase au chargement)",
                      "Dates d'utilisation du kit Firebase (aucun identifiant de visiteur), jointes aux requêtes vers Firebase pour son fonctionnement technique",
                      "30 jours glissants",
                      "Non requis : composant technique du service de base de données, sans suivi de navigation",
                    ],
                  },
                  {
                    cells: [
                      code("castordevs:v1:profiles"),
                      "localStorage",
                      "Copie de votre profil pour un affichage rapide et hors-ligne",
                      "Jusqu'à la déconnexion ou la suppression du compte",
                      "Non requis : strictement nécessaire",
                    ],
                  },
                  {
                    cells: [
                      code("castordevs:v1:preferences:{uid}"),
                      "localStorage",
                      "Réglages d'Henri et cartes jetées",
                      "Jusqu'à la déconnexion ou la suppression du compte",
                      "Non requis : réglage choisi par vous",
                    ],
                  },
                  {
                    cells: [
                      code("castordevs:v1:audience-optout"),
                      "localStorage (seulement si vous refusez)",
                      "Retenir votre refus de la mesure d'audience",
                      "13 mois",
                      "Non requis : mémorise votre choix",
                    ],
                  },
                ]}
              />
              <p>
                Aucun script de réseau social, de publicité ou d&apos;analyse (Google Analytics, pixel Meta, etc.)
                n&apos;est chargé. La protection anti-robots reCAPTCHA (App Check) est désactivée par défaut sur ce
                déploiement (aucune clé <code className="tw:text-white">VITE_FIREBASE_APPCHECK_SITE_KEY</code> configurée) :
                elle ne serait activée qu&apos;après mise à jour de cette page. En mode développement local uniquement,
                une clé technique <code className="tw:text-white">castordevs:v1:dev-session</code> peut être écrite dans{" "}
                <code className="tw:text-white">localStorage</code> pour simuler les comptes de test (désactivée en
                production).
              </p>
            </LegalSection>

            <LegalSection id="audience" title="5. Mesure d'audience maison, anonyme et publique">
              <p>
                Pour savoir si le site est utilisé, nous comptons les pages vues avec notre propre compteur (code
                source : {code("src/lib/audience.ts")}). À chaque page affichée, le navigateur ajoute +1 à un compteur
                du jour, par exemple « Gacha : 42 vues le 4 décembre ». C&apos;est tout :
              </p>
              <ul className="tw:list-disc tw:space-y-1.5 tw:pl-5">
                <li>aucun cookie, aucun identifiant, rien n&apos;est lu ni écrit sur votre appareil ;</li>
                <li>ni adresse IP, ni navigateur, ni pseudo ne sont enregistrés : impossible de suivre une personne ;</li>
                <li>
                  les compteurs ne servent qu&apos;à nos statistiques, ne sont croisés avec aucune autre donnée et sont{" "}
                  <Link to="/statistiques">publics</Link> ;
                </li>
                <li>ils sont supprimés automatiquement au bout de {AUDIENCE.retentionMonths} mois ;</li>
                <li>
                  les règles de la base n&apos;acceptent que des « +1 » sur une liste fermée de compteurs : aucune donnée
                  personnelle ne peut y être écrite.
                </li>
              </ul>
              <p>
                Ce dispositif remplit les conditions d&apos;exemption de consentement fixées par la CNIL pour la mesure
                d&apos;audience. Vous pouvez quand même vous y opposer, aussi simplement que l&apos;accepter :
              </p>
              <AudienceChoice />
            </LegalSection>

            <LegalSection id="partage" title="6. Boutons de partage">
              <p>
                Les boutons « Partager » (X, Bluesky, LinkedIn, Facebook, WhatsApp) sont de simples liens. Aucun module
                des réseaux sociaux n&apos;est intégré à la page : tant que vous ne cliquez pas, ces réseaux ne savent
                pas que vous êtes ici. Si vous cliquez, vous arrivez sur leur site, qui applique sa propre politique.
                Nous comptons seulement le nombre de clics par réseau (sans savoir qui a cliqué), dans la mesure
                d&apos;audience ci-dessus.
              </p>
            </LegalSection>

            <LegalSection id="securite" title="7. Sécurité">
              <ul className="tw:list-disc tw:space-y-1.5 tw:pl-5">
                <li>connexion chiffrée (HTTPS) et en-têtes de sécurité stricts (CSP, HSTS, anti-iframe) ;</li>
                <li>mots de passe jamais stockés par nous : Firebase les conserve hachés ;</li>
                <li>
                  règles d&apos;accès Firestore : chaque joueur ne peut lire et modifier que ses propres documents
                  (fichier {code("firestore.rules")}).
                </li>
              </ul>
            </LegalSection>

            <LegalSection id="droits" title="8. Vos droits">
              <p>
                Vous disposez des droits d&apos;accès, de rectification, d&apos;effacement, de limitation,
                d&apos;opposition et de portabilité (art. 15 à 21 RGPD), ainsi que du droit de définir des directives sur
                le sort de vos données après votre décès. Pour les exercer, écrivez à{" "}
                <Fill value={PUBLISHER.contactEmail} />. Votre pseudo, vos coins et votre collection sont aussi visibles à
                tout moment dans le jeu.
              </p>
              <p>
                Si vous estimez que vos droits ne sont pas respectés, vous pouvez adresser une réclamation à la{" "}
                {CNIL.name}, {CNIL.address} ou en ligne :{" "}
                <a href={CNIL.url} target="_blank" rel="noopener noreferrer">
                  cnil.fr/fr/plaintes
                </a>
                .
              </p>

              <div className="tw:mt-2 tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-bg)]/80 tw:p-4">
                <h3 className="tw:m-0 tw:text-sm tw:font-bold tw:text-white">Effacer mon compte tout de suite</h3>
                {deletedMessage && (
                  <p
                    role="status"
                    className="tw:mt-3 tw:rounded-lg tw:border tw:border-[var(--color-museum-emerald)]/40 tw:bg-[var(--color-museum-emerald)]/10 tw:p-3 tw:text-sm tw:text-[var(--color-museum-emerald)]"
                  >
                    {deletedMessage}
                  </p>
                )}
                {profile ? (
                  !confirmDelete ? (
                    <div className="tw:mt-3">
                      <p className="tw:mb-3">
                        Connecté en tant que <strong className="tw:text-white">{profile.pseudo}</strong>. La suppression
                        efface votre compte, votre profil, votre collection, vos préférences et le cache de ce
                        navigateur.
                      </p>
                      <button type="button" onClick={() => setConfirmDelete(true)} className="btn btn-danger">
                        Supprimer mon compte et mes données
                      </button>
                    </div>
                  ) : (
                    <div className="tw:mt-3 tw:rounded-xl tw:border tw:border-[var(--color-museum-border)] tw:bg-[var(--color-museum-surface)]/80 tw:p-4">
                      <DeleteAccountPanel
                        profile={profile}
                        idPrefix="privacy-delete"
                        onCancel={() => setConfirmDelete(false)}
                        onDeleted={handleAccountDeleted}
                      />
                    </div>
                  )
                ) : (
                  <p className="tw:mt-2">
                    Aucun compte connecté dans ce navigateur.{" "}
                    <Link to="/login" className="tw:font-semibold tw:text-[var(--color-museum-accent-light)] tw:underline">
                      Se connecter
                    </Link>{" "}
                    pour supprimer son compte.
                  </p>
                )}
              </div>
            </LegalSection>
          </div>
        </div>
      </div>
    </>
  );
}
