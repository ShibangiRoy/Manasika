// Guards against images that "exist" but cannot render, e.g. Git LFS pointer files that
// were committed instead of the real image (hosts like Render don't fetch LFS objects).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const assetPattern = /\.(png|jpe?g|gif|webp|svg|ico|avif)$/i;

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) yield* walk(full);
    else yield full;
  }
}

const assets = ["src", "public"].flatMap((dir) => [...walk(path.join(appRoot, dir))]).filter((file) => assetPattern.test(file));

const signatures = {
  png: (b) => b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
  jpg: (b) => b[0] === 0xff && b[1] === 0xd8,
  jpeg: (b) => b[0] === 0xff && b[1] === 0xd8,
  gif: (b) => b.subarray(0, 3).toString() === "GIF",
  webp: (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP",
  ico: (b) => b[0] === 0 && b[1] === 0 && b[2] === 1,
  svg: (b) => /<svg[\s>]/i.test(b.toString("utf8", 0, 2048)),
  avif: (b) => b.subarray(4, 12).toString().startsWith("ftypavi"),
};

test("app images are real image files, not LFS pointers", () => {
  assert.ok(assets.length > 0, "expected some images under src/ or public/");
  const bad = assets.filter((file) => {
    const bytes = readFileSync(file);
    const extension = path.extname(file).slice(1).toLowerCase();
    return bytes.toString("utf8", 0, 40).startsWith("version https://git-lfs") || !signatures[extension](bytes);
  });
  assert.deepEqual(bad.map((file) => path.relative(appRoot, file)), []);
});
