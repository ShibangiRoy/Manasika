// Builds the compact Zodiac atlas index from the full astrology library.
// The atlas shows a title, one body text, a source/category label and up to three tags per note,
// so the 10.4 MB library (dozens of long fields per record) shrinks to just what's displayed.
// Run: node scripts/build-atlas-index.mjs   (also runs before every build)
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceFile = path.join(root, "public", "data", "cosmic", "astrology-reference.json");
const outFile = path.join(root, "public", "data", "cosmic", "atlas-index.json");

const text = (value) => (value === undefined || value === null ? "" : String(value).replace(/\s+/g, " ").trim());
const library = JSON.parse(readFileSync(sourceFile, "utf8"));
const sources = [];
const sourceIndex = (name) => {
  let index = sources.indexOf(name);
  if (index === -1) index = sources.push(name) - 1;
  return index;
};

const records = library.records.map((record) => {
  const title = text(record.title || record.name || record.event || `${record.planet || "Celestial"} reflection`);
  const body = text(record.traditional_interpretation || record.emotional_themes || record.growth_or_reframing || record.interpretation || record.description || record.astronomical_fact || "A reference entry from the supplied astrology dataset.");
  const entry = { s: sourceIndex(text(record.source)), t: title, b: body };
  if (record.category) entry.c = text(record.category);
  if (record.planet) entry.p = text(record.planet);
  if (record.house !== undefined && record.house !== null && record.house !== "") entry.h = text(record.house);
  if (record.aspect) entry.a = text(record.aspect);
  if (record.zodiac_sign) entry.z = text(record.zodiac_sign);
  if (record.event) entry.e = text(record.event);
  // Extra searchable text that isn't already in the title or body.
  const extra = [record.traditional_interpretation, record.growth_or_reframing].map(text).filter((value) => value && value !== body).join(" ");
  if (extra) entry.x = extra;
  return entry;
});

const index = { version: library.version, record_count: records.length, sources, records };
writeFileSync(outFile, JSON.stringify(index));
const before = readFileSync(sourceFile).length;
const after = readFileSync(outFile).length;
console.log(`Atlas index: ${records.length} notes, ${(before / 1024 / 1024).toFixed(1)} MB -> ${(after / 1024 / 1024).toFixed(1)} MB`);
