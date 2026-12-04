// Statistiques d'audience publiques : lecture des compteurs anonymes `audience/{AAAA-MM-JJ}`.
// Accessible à tous (et au jury) sans compte : la lecture est publique dans firestore.rules.

import { collection, getDocsFromServer, limit, orderBy, query, waitForPendingWrites } from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { AUDIENCE, SITE } from "../data/siteInfo";
import {
  AUDIENCE_PAGES,
  parseAudienceDoc,
  SHARE_NETWORKS,
  type AudienceDay,
  type AudiencePage,
  type ShareNetwork,
} from "../lib/audience";
import { db } from "../lib/firebase";

const RANGES = [7, 30, 90] as const;

function sum<K extends string>(days: AudienceDay[], pick: (d: AudienceDay) => Record<K, number>, keys: K[]) {
  const out = Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;
  for (const d of days) for (const k of keys) out[k] += pick(d)[k];
  return out;
}

function Bars({ entries, label }: { entries: [string, number][]; label: string }) {
  const max = Math.max(1, ...entries.map(([, v]) => v));
  return (
    <ul className="tw:m-0 tw:list-none tw:space-y-2 tw:p-0" aria-label={label}>
      {entries.map(([name, value]) => (
        <li key={name} className="tw:grid tw:grid-cols-[9rem_1fr_3.5rem] tw:items-center tw:gap-3 tw:text-sm">
          <span className="tw:truncate tw:text-[var(--color-museum-muted)]">{name}</span>
          <span className="tw:h-3 tw:overflow-hidden tw:rounded-full tw:bg-white/5" aria-hidden="true">
            <span
              className="tw:block tw:h-full tw:rounded-full tw:bg-[var(--color-museum-accent-light)]"
              style={{ width: `${(value / max) * 100}%` }}
            />
          </span>
          <span className="tw:text-right tw:font-semibold tw:tabular-nums tw:text-white">
            {value.toLocaleString("fr-FR")}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function Statistiques() {
  const [days, setDays] = useState<AudienceDay[] | null>(null);
  const [error, setError] = useState<string | null>(() =>
    db ? null : "La base de données n'est pas configurée sur ce déploiement.",
  );
  const [now] = useState(() => Date.now());
  const [range, setRange] = useState<(typeof RANGES)[number]>(30);

  useEffect(() => {
    let active = true;
    if (!db) return;
    const firestore = db;
    // On attend que le +1 de cette page soit enregistré, puis on lit la valeur du serveur
    // (sinon le cache local renverrait l'incrément seul, sans le total déjà stocké).
    waitForPendingWrites(firestore)
      .catch(() => undefined)
      .then(() => getDocsFromServer(query(collection(firestore, AUDIENCE.collection), orderBy("day", "desc"), limit(400))))
      .then((snap) => {
        if (active) setDays(snap.docs.map((d) => parseAudienceDoc(d.data())));
      })
      .catch(() => {
        if (active) setError("Impossible de charger les statistiques pour le moment.");
      });
    return () => {
      active = false;
    };
  }, []);

  const view = useMemo(() => {
    if (!days) return null;
    const since = new Date(now - (range - 1) * 86_400_000).toISOString().slice(0, 10);
    const inRange = days.filter((d) => d.day >= since);
    const pageKeys = Object.keys(AUDIENCE_PAGES) as AudiencePage[];
    const shareKeys = Object.keys(SHARE_NETWORKS) as ShareNetwork[];
    const pages = sum(inRange, (d) => d.pages, pageKeys);
    const shares = sum(inRange, (d) => d.shares, shareKeys);
    return {
      inRange,
      total: inRange.reduce((n, d) => n + d.total, 0),
      visites: inRange.reduce((n, d) => n + d.visites, 0),
      partages: shareKeys.reduce((n, k) => n + shares[k], 0),
      pages: pageKeys.map((k) => [AUDIENCE_PAGES[k], pages[k]] as [string, number]).sort((a, b) => b[1] - a[1]),
      shares: shareKeys.map((k) => [SHARE_NETWORKS[k], shares[k]] as [string, number]).sort((a, b) => b[1] - a[1]),
      daily: [...inRange].reverse(),
    };
  }, [days, range, now]);

  const maxDaily = view ? Math.max(1, ...view.daily.map((d) => d.total)) : 1;

  return (
    <>
      <Helmet>
        <title>Statistiques de fréquentation — {SITE.name}</title>
        <meta name="description" content="Statistiques de fréquentation publiques et anonymes du Musée des réussites de l'Humanité." />
      </Helmet>

      <div className="page-container">
        <header className="tw:mb-8">
          <h1 className="page-title">Statistiques de fréquentation</h1>
          <p className="page-subtitle tw:max-w-3xl">
            Nos chiffres d&apos;audience, en accès libre. Ils viennent de notre compteur maison : aucun cookie, aucune
            donnée personnelle, seulement des totaux par jour (
            <Link to="/confidentialite#audience">comment ça marche</Link>).
          </p>
        </header>

        <div className="tw:mb-6 tw:flex tw:flex-wrap tw:gap-2" role="group" aria-label="Période">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              aria-pressed={range === r}
              className={`btn ${range === r ? "btn-primary" : "btn-secondary"} tw:min-h-9 tw:px-3 tw:py-1.5 tw:text-xs`}
            >
              {r} derniers jours
            </button>
          ))}
        </div>

        {error && (
          <p role="alert" className="museum-panel tw:p-6 tw:text-sm tw:text-[var(--color-museum-muted)]">
            {error}
          </p>
        )}
        {!error && !view && <p className="tw:text-sm tw:text-[var(--color-museum-muted)]">Chargement…</p>}

        {view && (
          <div className="tw:space-y-6">
            <dl className="tw:grid tw:grid-cols-1 tw:gap-4 tw:sm:grid-cols-3">
              {[
                ["Pages vues", view.total],
                ["Visites", view.visites],
                ["Partages", view.partages],
              ].map(([label, value]) => (
                <div key={label} className="museum-panel tw:p-5">
                  <dt className="tw:text-xs tw:font-bold tw:uppercase tw:tracking-wider tw:text-[var(--color-museum-muted)]">
                    {label}
                  </dt>
                  <dd className="tw:m-0 tw:mt-1 tw:text-3xl tw:font-extrabold tw:tabular-nums tw:text-white">
                    {Number(value).toLocaleString("fr-FR")}
                  </dd>
                </div>
              ))}
            </dl>

            <section className="museum-panel tw:p-6" aria-labelledby="stats-daily">
              <h2 id="stats-daily" className="tw:m-0 tw:text-lg tw:font-bold tw:text-white">
                Pages vues par jour
              </h2>
              {view.daily.length === 0 ? (
                <p className="tw:mt-3 tw:text-sm tw:text-[var(--color-museum-muted)]">Aucune visite sur la période.</p>
              ) : (
                <div className="tw:mt-4 tw:flex tw:h-40 tw:items-end tw:gap-1" role="img" aria-label="Histogramme des pages vues par jour">
                  {view.daily.map((d) => (
                    <div
                      key={d.day}
                      title={`${d.day} : ${d.total} pages vues, ${d.visites} visites`}
                      className="tw:min-w-1 tw:max-w-12 tw:flex-1 tw:rounded-t tw:bg-[var(--color-museum-accent-light)]/80"
                      style={{ height: `${Math.max(2, (d.total / maxDaily) * 100)}%` }}
                    />
                  ))}
                </div>
              )}
            </section>

            <div className="tw:grid tw:grid-cols-1 tw:gap-6 tw:lg:grid-cols-2">
              <section className="museum-panel tw:p-6" aria-labelledby="stats-pages">
                <h2 id="stats-pages" className="tw:m-0 tw:mb-4 tw:text-lg tw:font-bold tw:text-white">
                  Pages les plus vues
                </h2>
                <Bars entries={view.pages} label="Pages vues par page" />
              </section>
              <section className="museum-panel tw:p-6" aria-labelledby="stats-shares">
                <h2 id="stats-shares" className="tw:m-0 tw:mb-4 tw:text-lg tw:font-bold tw:text-white">
                  Partages par réseau
                </h2>
                <Bars entries={view.shares} label="Clics sur les boutons de partage" />
              </section>
            </div>

            <details className="museum-panel tw:p-6">
              <summary className="tw:cursor-pointer tw:font-semibold tw:text-white">Données brutes (tableau)</summary>
              <div className="tw:mt-4 tw:overflow-x-auto">
                <table className="tw:w-full tw:text-left tw:text-xs">
                  <thead className="tw:text-white">
                    <tr>
                      <th scope="col" className="tw:py-1 tw:pr-4">Jour (UTC)</th>
                      <th scope="col" className="tw:py-1 tw:pr-4">Pages vues</th>
                      <th scope="col" className="tw:py-1 tw:pr-4">Visites</th>
                      <th scope="col" className="tw:py-1">Partages</th>
                    </tr>
                  </thead>
                  <tbody className="tw:text-[var(--color-museum-muted)]">
                    {[...view.daily].reverse().map((d) => (
                      <tr key={d.day}>
                        <td className="tw:py-1 tw:pr-4">{d.day}</td>
                        <td className="tw:py-1 tw:pr-4 tw:tabular-nums">{d.total}</td>
                        <td className="tw:py-1 tw:pr-4 tw:tabular-nums">{d.visites}</td>
                        <td className="tw:py-1 tw:tabular-nums">
                          {Object.values(d.shares).reduce((a, b) => a + b, 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>

            <p className="tw:text-xs tw:text-[var(--color-museum-muted)]">
              Une « visite » correspond à un chargement du site ; les changements de page suivants comptent comme pages
              vues. Les visiteurs qui ont refusé la mesure, ou dont le navigateur envoie le signal Global Privacy Control
              ou Do Not Track, ne sont pas comptés. Les compteurs sont effacés au bout de {AUDIENCE.retentionMonths} mois.
            </p>
          </div>
        )}
      </div>
    </>
  );
}
