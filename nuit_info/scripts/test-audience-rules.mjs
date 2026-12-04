// Vérifie sur l'émulateur Firestore que les règles de la mesure d'audience (`audience/{jour}`)
// n'acceptent que des +1 anonymes sur des compteurs connus.
//
//   npx firebase-tools emulators:start --only firestore --project demo-nuit-info
//   node scripts/test-audience-rules.mjs            (sortie texte)
//   node scripts/test-audience-rules.mjs --json     (sortie JSON, utilisée par le dossier PDF)

import { initializeApp } from "firebase/app";
import {
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDoc,
  getFirestore,
  increment,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";

const HOST = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";
const [host, port] = HOST.split(":");

const app = initializeApp({ projectId: "demo-nuit-info", apiKey: "demo", appId: "demo" });
const db = getFirestore(app);
connectFirestoreEmulator(db, host, Number(port));

const today = new Date().toISOString().slice(0, 10);
const expireFor = (day, months = 25) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return Timestamp.fromDate(d);
};
const ref = (day = today) => doc(db, "audience", day);
const base = (day = today) => ({ day, expireAt: expireFor(day) });

const results = [];
async function check(name, expected, fn) {
  let outcome;
  try {
    await fn();
    outcome = "autorisé";
  } catch (err) {
    outcome = err?.code === "permission-denied" ? "refusé" : `erreur (${err?.code ?? err})`;
  }
  results.push({ name, expected, outcome, ok: outcome === expected });
}

// Point de départ propre : le document du jour n'existe pas encore pour ce test.
// (On ne peut pas le supprimer via les règles : on utilise un jour « aujourd'hui » unique par émulateur.)

await check("Première page vue du jour (création avec +1)", "autorisé", () =>
  setDoc(ref(), { ...base(), total: increment(1), v_accueil: increment(1), visites: increment(1) }, { merge: true }),
);
await check("Page vue suivante (+1 sur total et v_gacha)", "autorisé", () =>
  setDoc(ref(), { ...base(), total: increment(1), v_gacha: increment(1) }, { merge: true }),
);
await check("Clic sur un bouton de partage (+1 sur s_bluesky)", "autorisé", () =>
  setDoc(ref(), { ...base(), s_bluesky: increment(1) }, { merge: true }),
);
await check("Lecture publique des compteurs (sans compte)", "autorisé", () => getDoc(ref()));

await check("Gonfler un compteur (total = 1 000 000)", "refusé", () => updateDoc(ref(), { total: 1_000_000 }));
await check("Incrément de +2", "refusé", () => updateDoc(ref(), { total: increment(2) }));
await check("Décrément (-1)", "refusé", () => updateDoc(ref(), { total: increment(-1) }));
await check("Ajouter une donnée personnelle (champ ip)", "refusé", () =>
  setDoc(ref(), { ip: "203.0.113.7", total: increment(1) }, { merge: true }),
);
await check("Ajouter un identifiant de visiteur (champ uid)", "refusé", () =>
  setDoc(ref(), { uid: "abc123" }, { merge: true }),
);
await check("Repousser la suppression (expireAt dans 10 ans)", "refusé", () =>
  updateDoc(ref(), { expireAt: expireFor(today, 120) }),
);
await check("Modifier 4 compteurs d'un coup", "refusé", () =>
  updateDoc(ref(), { total: increment(1), visites: increment(1), v_casino: increment(1), s_x: increment(1) }),
);
await check("Supprimer les statistiques", "refusé", () => deleteDoc(ref()));
await check("Écrire dans un jour passé (2025-01-01)", "refusé", () =>
  setDoc(ref("2025-01-01"), { ...base("2025-01-01"), total: increment(1) }, { merge: true }),
);
await check("Créer un jour avec une conservation de 10 ans", "refusé", () => {
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  return setDoc(ref(tomorrow), { day: tomorrow, expireAt: expireFor(tomorrow, 120), total: increment(1) });
});
await check("Créer un document avec un texte libre", "refusé", () => {
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  return setDoc(ref(tomorrow), { ...base(tomorrow), total: increment(1), v_autre: "coucou" });
});
await check("Écrire dans une autre collection (visiteurs)", "refusé", () =>
  setDoc(doc(db, "visiteurs", "x"), { ip: "203.0.113.7" }),
);

const snap = await getDoc(ref());
const finalDoc = snap.exists() ? { ...snap.data(), expireAt: snap.data().expireAt.toDate().toISOString() } : null;

if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ day: today, results, finalDoc }, null, 2));
} else {
  for (const r of results) console.log(`${r.ok ? "✔" : "✘"} ${r.name} → ${r.outcome} (attendu : ${r.expected})`);
  console.log("\nDocument du jour après les tests :", finalDoc);
}
const failed = results.filter((r) => !r.ok).length;
process.exit(failed ? 1 : 0);
