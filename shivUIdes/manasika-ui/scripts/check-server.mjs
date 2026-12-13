// Syntax-checks the API entry point and every module under server/ without starting the server.
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const files = ["server.mjs", ...readdirSync(path.join(appRoot, "server")).filter((f) => f.endsWith(".mjs")).map((f) => path.join("server", f))];
let failed = false;
for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], { cwd: appRoot, stdio: "inherit" });
  if (result.status !== 0) failed = true;
}
console.log(failed ? "Server syntax check failed." : `Server syntax check passed (${files.length} files).`);
process.exit(failed ? 1 : 0);
