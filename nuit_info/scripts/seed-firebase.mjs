// Script d'initialisation de la base Firebase Emulator :
// - Crée l'utilisateur database/admin (`admin` / `admin` -> `admin@castordevs.local`, rôle `admin`)
// - Crée l'utilisateur app (`test` / `test` -> `test@castordevs.local`, rôle `user`)
// - Supprime les anciennes cartes obsolètes de `cards`
// - Peuple les 3 collections Firestore : `users`, `collections`, et les 15 000 cartes Wikimaster dans `cards` (propriétés en Base64).
//
// Usage :
//   npm run seed:firebase
//   node scripts/seed-firebase.mjs --dry-run

import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url);
const { loadCatalog } = await jiti.import("../src/data/cards.ts");
const CARDS = await loadCatalog();
const { encodeCardPropertiesBase64 } = await jiti.import("../src/lib/cardCodec.ts");
const { STARTING_COINS } = await jiti.import("../src/store/profile.ts");

const dryRun = process.argv.includes("--dry-run");
const projectId = process.env.VITE_FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || "demo-nuit-info";
const authHost = (process.env.FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099").replace(/^https?:\/\//, "");
const firestoreHost = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080").replace(/^https?:\/\//, "");

const AUTH_BASE = `http://${authHost}/identitytoolkit.googleapis.com/v1/projects/${projectId}`;
const FIRESTORE_DB = `projects/${projectId}/databases/(default)`;
const FIRESTORE_DOCS_BASE = `http://${firestoreHost}/v1/${FIRESTORE_DB}/documents`;
const FIRESTORE_COMMIT_URL = `http://${firestoreHost}/v1/${FIRESTORE_DB}/documents:commit`;
const FIRESTORE_BATCH_LIMIT = 400;

const OWNER_HEADERS = {
  "Content-Type": "application/json",
  Authorization: "Bearer owner",
};

const now = Date.now();

const SEED_ACCOUNTS = [
  {
    uid: "dev-admin",
    loginAlias: "admin",
    loginPasswordAlias: "admin",
    email: "admin@castordevs.local",
    firebasePassword: "admin-castor-2026",
    pseudo: "Admin",
    role: "admin",
    coins: STARTING_COINS,
    collection: {},
  },
  {
    uid: "dev-test",
    loginAlias: "test",
    loginPasswordAlias: "test",
    email: "test@castordevs.local",
    firebasePassword: "test-castor-2026",
    pseudo: "Testeur",
    role: "user",
    coins: STARTING_COINS,
    collection: {},
  },
];

function toFirestoreValue(value) {
  if (value === null) return { nullValue: null };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  if (typeof value === "string") return { stringValue: value };
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map(toFirestoreValue) } };
  }
  if (typeof value === "object") {
    const fields = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  throw new Error(`Type Firestore non supporté : ${typeof value}`);
}

function toFirestoreDocument(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) fields[k] = toFirestoreValue(v);
  }
  return { fields };
}

async function upsertEmulatorAuthUser(account) {
  const lookupRes = await fetch(`${AUTH_BASE}/accounts:lookup`, {
    method: "POST",
    headers: OWNER_HEADERS,
    body: JSON.stringify({ email: [account.email] }),
  });

  if (!lookupRes.ok) {
    throw new Error(`Auth lookup failed (${lookupRes.status}): ${await lookupRes.text()}`);
  }

  const lookupJson = await lookupRes.json();
  const existing = Array.isArray(lookupJson.users) ? lookupJson.users[0] : undefined;
  const endpoint = existing ? `${AUTH_BASE}/accounts:update` : `${AUTH_BASE}/accounts`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: OWNER_HEADERS,
    body: JSON.stringify({
      localId: existing?.localId ?? account.uid,
      email: account.email,
      password: account.firebasePassword,
      displayName: account.pseudo,
      emailVerified: true,
      customAttributes: JSON.stringify({ role: account.role }),
    }),
  });

  if (!res.ok) {
    throw new Error(`Auth upsert failed for ${account.email} (${res.status}): ${await res.text()}`);
  }

  const saved = await res.json();
  return saved.localId ?? existing?.localId ?? account.uid;
}

async function upsertFirestoreDoc(collectionName, docId, payload) {
  const res = await fetch(`${FIRESTORE_DOCS_BASE}/${collectionName}/${encodeURIComponent(docId)}`, {
    method: "PATCH",
    headers: OWNER_HEADERS,
    body: JSON.stringify(toFirestoreDocument(payload)),
  });

  if (!res.ok) {
    throw new Error(`Firestore PATCH ${collectionName}/${docId} failed (${res.status}): ${await res.text()}`);
  }
}

async function commitWrites(writes) {
  for (let i = 0; i < writes.length; i += FIRESTORE_BATCH_LIMIT) {
    const chunk = writes.slice(i, i + FIRESTORE_BATCH_LIMIT);
    const res = await fetch(FIRESTORE_COMMIT_URL, {
      method: "POST",
      headers: OWNER_HEADERS,
      body: JSON.stringify({ writes: chunk }),
    });
    if (!res.ok) {
      throw new Error(`Firestore commit batch failed (${res.status}): ${await res.text()}`);
    }
  }
}

async function clearExistingCards() {
  const toDelete = [];
  let pageToken = "";

  do {
    const params = new URLSearchParams({ pageSize: "300" });
    params.append("mask.fieldPaths", "id");
    if (pageToken) params.set("pageToken", pageToken);

    const res = await fetch(`${FIRESTORE_DOCS_BASE}/cards?${params.toString()}`, {
      method: "GET",
      headers: OWNER_HEADERS,
    });
    if (!res.ok) {
      throw new Error(`Firestore list cards failed (${res.status}): ${await res.text()}`);
    }
    const json = await res.json();
    if (Array.isArray(json.documents)) {
      for (const d of json.documents) {
        if (d.name) toDelete.push({ delete: d.name });
      }
    }
    pageToken = json.nextPageToken || "";
  } while (pageToken);

  if (toDelete.length > 0) {
    await commitWrites(toDelete);
  }
  return toDelete.length;
}

function buildUserAndCollectionPayloads(account, uid) {
  const normalizedCards = {};
  let totalCards = 0;
  for (const [cardId, count] of Object.entries(account.collection)) {
    if (Number.isInteger(count) && count > 0) {
      normalizedCards[cardId] = count;
      totalCards += count;
    }
  }

  const uniqueCards = Object.keys(normalizedCards).length;
  return {
    userDoc: {
      id: uid,
      pseudo: account.pseudo,
      role: account.role,
      coins: account.coins,
      gachaPulls: 10,
      gachaRechargeAt: null,
      createdAt: now,
      updatedAt: now,
    },
    collectionDoc: {
      userId: uid,
      cards: normalizedCards,
      totalCards,
      uniqueCards,
      duplicateCards: Math.max(0, totalCards - uniqueCards),
      updatedAt: now,
    },
  };
}

function buildCardDocs() {
  return CARDS.map((card) => ({
    id: card.id,
    propertiesBase64: encodeCardPropertiesBase64(card),
    encoding: "base64-json",
    updatedAt: now,
  }));
}

async function main() {
  const cardDocs = buildCardDocs();

  if (dryRun) {
    const previewUsers = SEED_ACCOUNTS.map((acc) => {
      const { userDoc, collectionDoc } = buildUserAndCollectionPayloads(acc, acc.uid);
      return {
        loginAlias: `${acc.loginAlias}/${acc.loginPasswordAlias}`,
        firebaseEmail: acc.email,
        userDoc,
        collectionDoc,
      };
    });
    console.log(
      JSON.stringify(
        {
          projectId,
          usersCount: previewUsers.length,
          cardsCount: cardDocs.length,
          accounts: previewUsers,
          sampleCardDoc: cardDocs[0],
        },
        null,
        2,
      ),
    );
    return;
  }

  for (const account of SEED_ACCOUNTS) {
    const uid = await upsertEmulatorAuthUser(account);
    const { userDoc, collectionDoc } = buildUserAndCollectionPayloads(account, uid);
    await upsertFirestoreDoc("users", uid, userDoc);
    await upsertFirestoreDoc("collections", uid, collectionDoc);
    console.log(
      `[seed] Compte '${account.loginAlias}/${account.loginPasswordAlias}' (${account.email}, role=${account.role}, uid=${uid}) synchronisé dans Auth + users + collections.`,
    );
  }

  const deletedCount = await clearExistingCards();
  const cardWrites = cardDocs.map((cardDoc) => ({
    update: {
      name: `${FIRESTORE_DB}/documents/cards/${encodeURIComponent(cardDoc.id)}`,
      ...toFirestoreDocument(cardDoc),
    },
  }));
  await commitWrites(cardWrites);
  console.log(`[seed] ${deletedCount} ancienne(s) carte(s) supprimée(s), ${cardDocs.length} cartes Wikimaster encodées en Base64 synchronisées dans cards.`);
}

main().catch((err) => {
  console.error("[seed] Échec :", err instanceof Error ? err.message : err);
  console.error(
    "[seed] Vérifiez que les émulateurs Firebase Auth et Firestore tournent (`firebase emulators:start`) ou lancez avec `--dry-run`.",
  );
  process.exitCode = 1;
});
