// Extrait les 15 000 cartes de "Wikimaster — 10 000 innovations.xlsx" vers src/data/cards.json
// sans dépendance externe (lecture ZIP + XML avec node:zlib).
//
// Usage : npm run import:cards

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { inflateRawSync } from "node:zlib";

const XLSX_PATH = resolve("Wikimaster — 10 000 innovations.xlsx");
const OUTPUT_PATH = resolve("src/data/cards.json");
const SHARDS_DIR = resolve("src/data/shards");
const FEATURED_PATH = resolve("src/data/featuredCards.json");
const FEATURED_IDS = new Set([
  "N1-ESP-0038", "N2-SAN-0014", "N1-ECO-0013",
  "N1-ECO-0001", "N1-SCI-0032", "N2-ESP-0005", "N3-ECO-0002", "N4-ESP-0004",
  "N1-NUM-0004", "N1-NUM-0027", "N2-EUR-0037", "N2-NUM-0036",
  "N2-NUM-0001", "N2-NUM-0011", "N2-SCI-0023",
  "N1-SCI-0045", "N2-ESP-0026", "N2-SCI-0019",
]);

const CATEGORIES = [
  "ecologie",
  "europe",
  "defense",
  "sante",
  "numerique",
  "espace",
  "energie",
  "mobilite",
  "alimentation",
  "societe",
  "science",
  "inventeurs",
  "hasards",
];

const CATEGORY_MAP = new Map([
  ["Écologie & Climat", 0],
  ["Europe & Géopolitique", 1],
  ["Défense & Sécurité civile", 2],
  ["Santé & Médecine", 3],
  ["Numérique & IA", 4],
  ["Espace", 5],
  ["Énergie", 6],
  ["Mobilité & Transports", 7],
  ["Alimentation & Agriculture", 8],
  ["Société, Culture & Inclusion", 9],
  ["Sciences fondamentales", 10],
  ["Le Grenier des Inventeurs", 11],
  ["Hasards heureux & aventures humaines", 12],
]);

const RARITIES = ["commune", "rare", "epique", "legendaire", "futur"];
const RARITY_MAP = new Map([
  ["Commune", 0],
  ["Rare", 1],
  ["Épique", 2],
  ["Légendaire", 3],
  ["Futuriste", 4],
]);

const STATUSES = ["reel", "imagine", "annonce"];
const STATUS_MAP = new Map([
  ["réel", 0],
  ["imaginé", 1],
  ["annoncé", 2],
]);

const AVAILABILITIES = ["pull", "casino"];
const AVAILABILITY_MAP = new Map([
  ["Pull", 0],
  ["Casino", 1],
]);

function readZipEntries(buffer) {
  // Recherche de la fin du répertoire central (EOCD signature 0x06054b50)
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) throw new Error("Archive ZIP invalide (EOCD introuvable).");

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);
  const entries = new Map();

  let offset = cdOffset;
  for (let i = 0; i < totalEntries; i++) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) {
      throw new Error("En-tête central ZIP invalide.");
    }
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const nameLen = buffer.readUInt16LE(offset + 28);
    const extraLen = buffer.readUInt16LE(offset + 30);
    const commentLen = buffer.readUInt16LE(offset + 32);
    const localHeaderOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.subarray(offset + 46, offset + 46 + nameLen).toString("utf8");

    const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const raw = buffer.subarray(dataStart, dataStart + compressedSize);

    entries.set(name, () => {
      if (method === 0) return raw.toString("utf8");
      if (method === 8) return inflateRawSync(raw).toString("utf8");
      throw new Error(`Méthode de compression ZIP non supportée : ${method}`);
    });

    offset += 46 + nameLen + extraLen + commentLen;
  }

  return entries;
}

function decodeXmlEntities(text) {
  return text
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)));
}

function parseSharedStrings(xml) {
  const strings = [];
  const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
  let siMatch;
  while ((siMatch = siRegex.exec(xml)) !== null) {
    let combined = "";
    tRegex.lastIndex = 0;
    let tMatch;
    while ((tMatch = tRegex.exec(siMatch[1])) !== null) {
      combined += decodeXmlEntities(tMatch[1]);
    }
    strings.push(combined);
  }
  return strings;
}

function parseRows(sheetXml, sharedStrings) {
  const rows = [];
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>/g;
  let rowMatch;

  while ((rowMatch = rowRegex.exec(sheetXml)) !== null) {
    const row = {};
    cellRegex.lastIndex = 0;
    let cellMatch;
    while ((cellMatch = cellRegex.exec(rowMatch[1])) !== null) {
      const attrs = cellMatch[1];
      const body = cellMatch[2];
      const refMatch = /\br="([A-Z]+)\d+"/.exec(attrs);
      if (!refMatch) continue;
      const col = refMatch[1];
      const typeMatch = /\bt="([^"]+)"/.exec(attrs);
      const cellType = typeMatch ? typeMatch[1] : "";

      if (cellType === "inlineStr") {
        const tMatch = /<t\b[^>]*>([\s\S]*?)<\/t>/.exec(body);
        row[col] = tMatch ? decodeXmlEntities(tMatch[1]) : "";
      } else {
        const vMatch = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body);
        if (!vMatch) {
          row[col] = "";
        } else if (cellType === "s") {
          row[col] = sharedStrings[Number(vMatch[1])] ?? "";
        } else {
          row[col] = decodeXmlEntities(vMatch[1]);
        }
      }
    }
    rows.push(row);
  }

  return rows;
}

const zipBuffer = readFileSync(XLSX_PATH);
const entries = readZipEntries(zipBuffer);
const sharedStringsXml = entries.get("xl/sharedStrings.xml")?.();
const sheetXml = entries.get("xl/worksheets/sheet1.xml")?.();
if (!sharedStringsXml || !sheetXml) {
  throw new Error("Feuille Innovations introuvable dans le classeur XLSX.");
}

const sharedStrings = parseSharedStrings(sharedStringsXml);
const parsedRows = parseRows(sheetXml, sharedStrings);
const dataRows = parsedRows.slice(1); // Ignorer l'en-tête

const seenIds = new Set();
const compactRows = [];

for (const row of dataRows) {
  const id = (row.J || "").trim();
  const nom = (row.A || "").trim();
  const imageUrl = (row.B || "").trim();
  const annee = (row.C || "").trim();
  const famille = (row.D || "").trim();
  const rarete = (row.E || "").trim();
  const disponible = (row.F || "").trim();
  const statut = (row.G || "").trim();
  const origine = (row.H || "").trim();
  const description = (row.I || "").trim();

  if (!id || !nom) continue;
  if (seenIds.has(id)) {
    throw new Error(`ID dupliqué détecté : ${id}`);
  }
  seenIds.add(id);

  const catIdx = CATEGORY_MAP.get(famille);
  const rarIdx = RARITY_MAP.get(rarete);
  const dispIdx = AVAILABILITY_MAP.get(disponible);
  const statIdx = STATUS_MAP.get(statut);

  if (catIdx === undefined) throw new Error(`Famille inconnue : ${famille}`);
  if (rarIdx === undefined) throw new Error(`Rareté inconnue : ${rarete}`);
  if (dispIdx === undefined) throw new Error(`Disponibilité inconnue : ${disponible}`);
  if (statIdx === undefined) throw new Error(`Statut inconnu : ${statut}`);

  compactRows.push([id, nom, imageUrl, annee, catIdx, rarIdx, dispIdx, statIdx, origine, description]);
}

const output = {
  categories: CATEGORIES,
  rarities: RARITIES,
  availabilities: AVAILABILITIES,
  statuses: STATUSES,
  rows: compactRows,
};

writeFileSync(OUTPUT_PATH, JSON.stringify(output), "utf8");

mkdirSync(SHARDS_DIR, { recursive: true });
const byCategory = CATEGORIES.map(() => []);
const rarityCounts = Object.fromEntries(RARITIES.map((r) => [r, 0]));
const featuredRows = [];
for (const row of compactRows) {
  byCategory[row[4]].push(row);
  rarityCounts[RARITIES[row[5]]] += 1;
  if (FEATURED_IDS.has(row[0])) featuredRows.push(row);
}
CATEGORIES.forEach((cat, idx) => {
  writeFileSync(resolve(SHARDS_DIR, `${cat}.json`), JSON.stringify({ rows: byCategory[idx] }), "utf8");
});
writeFileSync(
  FEATURED_PATH,
  JSON.stringify({
    categories: CATEGORIES,
    rarities: RARITIES,
    availabilities: AVAILABILITIES,
    statuses: STATUSES,
    totalCards: compactRows.length,
    rarityCounts,
    rows: featuredRows,
  }),
  "utf8",
);
console.log(`Importé ${compactRows.length} cartes depuis ${XLSX_PATH} -> ${OUTPUT_PATH} (+ 13 fragments dans ${SHARDS_DIR})`);
