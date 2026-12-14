// Every interface string wrapped in t()/translate() must have a Hindi translation,
// and placeholders like {name} must survive translation.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const dictionary = readFileSync("src/data/i18n/hi.ts", "utf8");
const entries = new Map();
for (const match of dictionary.matchAll(/^\s*(?:"((?:[^"\\]|\\.)*)"|([A-Za-z]+)):\s*"((?:[^"\\]|\\.)*)",$/gm)) {
  entries.set(match[1] ?? match[2], match[3]);
}

function sources(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sources(path) : /\.(tsx?|mjs)$/.test(name) ? [path] : [];
  });
}

const used = new Set();
for (const file of sources("src")) {
  const text = readFileSync(file, "utf8");
  for (const call of text.matchAll(/\b(?:t|translate)\(([^()]*)\)/g)) {
    // Literal strings in the first argument, including both branches of a ternary.
    const firstArgument = call[1].split(/,\s*\{/)[0];
    for (const literal of firstArgument.matchAll(/"((?:[^"\\]|\\.)*)"/g)) used.add(literal[1]);
  }
}

test("the Hindi dictionary parses", () => {
  assert.ok(entries.size > 150, `only ${entries.size} entries parsed`);
});

test("every translated string has a Hindi entry", () => {
  assert.ok(used.size > 150, `only ${used.size} translated strings found`);
  const missing = [...used].filter((key) => !entries.has(key));
  assert.deepEqual(missing, []);
});

test("placeholders survive translation", () => {
  for (const [key, value] of entries) {
    const names = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
    assert.equal(names(value), names(key), `placeholders differ for "${key}"`);
  }
});

test("navigation, mood and route labels are translated", () => {
  const content = readFileSync("src/data/content.ts", "utf8");
  const router = readFileSync("src/lib/router.ts", "utf8");
  const labels = [
    ...[...content.matchAll(/label: "([^"]+)"/g)].map((m) => m[1]),
    ...[...router.matchAll(/title: "([^"]+)"/g)].map((m) => m[1]),
  ];
  assert.ok(labels.length > 20);
  assert.deepEqual(labels.filter((label) => !entries.has(label)), []);
});

test("sign-in error messages are translated", () => {
  const auth = readFileSync("src/lib/auth.ts", "utf8");
  const body = auth.slice(auth.indexOf("export function authErrorMessage"));
  const messages = [...body.matchAll(/return "([^"]+)";/g)].map((m) => m[1]);
  assert.ok(messages.length >= 10);
  assert.deepEqual(messages.filter((message) => !entries.has(message)), []);
});
