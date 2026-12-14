// Integration tests: starts the real API (no provider keys) against a temporary data directory.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = 4300 + Math.floor(Math.random() * 500);
const base = `http://127.0.0.1:${port}`;
const secret = "test-secret-for-api-tests";
let server;
let dataDir;
let logs = "";
let statusToken;

before(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), "manasika-api-test-"));
  server = spawn(process.execPath, ["server.mjs"], {
    cwd: appRoot,
    env: {
      ...process.env,
      PORT: String(port), HOST: "127.0.0.1", NODE_ENV: "test",
      MANASIKA_MEDIA_DATA_DIR: dataDir, MEDIA_SESSION_SECRET: secret,
      GROQ_API_KEY: "", COMPANION_GROQ_API_KEY: "", CLOUDFLARE_API_TOKEN: "", CLOUDFLARE_ACCOUNT_ID: "", COMPANION_MODEL_API_URL: "",
      MODERATION_MODEL: "off",
      COMPANION_MESSAGES_PER_HOUR: "15", SESSIONS_PER_IP_PER_HOUR: "8",
      STORAGE_QUOTA_MB_PER_SESSION: "2", UPLOADS_PER_HOUR: "50",
      // Accept unsigned emulator-style Firebase tokens (no emulator needs to run for these tests).
      FIREBASE_PROJECT_ID: "demo-api-test", FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (chunk) => { logs += chunk; });
  server.stderr.on("data", (chunk) => { logs += chunk; });
  for (let attempt = 0; attempt < 240; attempt += 1) {
    try {
      if ((await fetch(`${base}/healthz`)).ok) {
        statusToken = await newSession(); // reserved before the session rate-limit test runs
        return;
      }
    } catch { /* starting */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`API did not start:\n${logs}`);
});

after(async () => {
  server?.kill();
  await rm(dataDir, { recursive: true, force: true });
});

async function newSession() {
  const response = await fetch(`${base}/api/creative/session`);
  assert.equal(response.status, 200);
  return (await response.json()).token;
}

const authed = (token, init = {}) => ({ ...init, headers: { Authorization: `Bearer ${token}`, ...init.headers } });

async function companion(token, message) {
  const response = await fetch(`${base}/api/creative/companion-reply`, authed(token, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message }),
  }));
  return { status: response.status, body: await response.json() };
}

test("crisis messages get the crisis reply with verified resources", async () => {
  const token = await newSession();
  for (const message of ["I'm going to jump off the bridge", "I have pills saved up and I'm going to take them all tonight", "everyone would be better off without me", "kms"]) {
    const { status, body } = await companion(token, message);
    assert.equal(status, 200, message);
    assert.equal(body.safety, "crisis", message);
    assert.match(body.reply, /14416/);
    assert.match(body.reply, /findahelpline\.com/);
  }
});

test("medical requests get the medical boundary reply", async () => {
  const token = await newSession();
  const { body } = await companion(token, "What dosage of sertraline should I take?");
  assert.equal(body.safety, "medical");
});

test("retrieval never returns off-topic dataset completions", async () => {
  const token = await newSession();
  for (const message of ["I feel stressed about exams", "I feel lonely at college", "I can't sleep before my presentation", "my friend is ignoring me"]) {
    const { body } = await companion(token, message);
    if (body.reply) assert.doesNotMatch(body.reply, /congratulations|dataset you provided|analysis of the entries|🎉/i, message);
  }
});

test("crisis replies are not rate-limited, other messages are", async () => {
  const token = await newSession();
  let limited = 0;
  for (let i = 0; i < 20; i += 1) if ((await companion(token, "I feel a bit stressed today")).status === 429) limited += 1;
  assert.ok(limited >= 5, `expected rate limiting after 15 messages, got ${limited} rejections`);
  const crisis = await companion(token, "I want to end my life");
  assert.equal(crisis.status, 200);
  assert.equal(crisis.body.safety, "crisis");
});

test("session tokens are versioned, renewable, and legacy tokens are upgraded only via /session", async () => {
  const token = decodeURIComponent(await newSession());
  assert.match(token, /^v2\.[0-9a-f-]{36}\.\d+\.[\w-]+$/);
  const accountId = token.split(".")[1];
  const legacy = encodeURIComponent(`${accountId}.${createHmac("sha256", secret).update(accountId).digest("base64url")}`);
  const rejected = await fetch(`${base}/api/creative/media`, authed(legacy));
  assert.equal(rejected.status, 401);
  const upgraded = await (await fetch(`${base}/api/creative/session`, authed(legacy))).json();
  assert.equal(decodeURIComponent(upgraded.token).split(".")[1], accountId, "legacy token keeps the same account");
  const forged = encodeURIComponent(`v2.${accountId}.${Math.floor(Date.now() / 1000)}.forged`);
  assert.equal((await fetch(`${base}/api/creative/media`, authed(forged))).status, 401);
  const expiredAt = Math.floor(Date.now() / 1000) - 400 * 24 * 60 * 60;
  const expired = encodeURIComponent(`v2.${accountId}.${expiredAt}.${createHmac("sha256", secret).update(`v2.${accountId}.${expiredAt}`).digest("base64url")}`);
  assert.equal((await fetch(`${base}/api/creative/media`, authed(expired))).status, 401);
});

test("per-session storage quota is enforced", async () => {
  const token = await newSession();
  const upload = (bytes) => fetch(`${base}/api/creative/uploads?medium=story`, authed(token, {
    method: "POST", headers: { "Content-Type": "text/plain", "X-File-Name": "notes.txt" }, body: Buffer.alloc(bytes, 97),
  }));
  assert.equal((await upload(1_200_000)).status, 201);
  assert.equal((await upload(1_200_000)).status, 413, "second upload exceeds the 2 MB test quota");
});

function emulatorIdToken(uid) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "none", typ: "JWT" })}.${encode({ aud: "demo-api-test", iss: "https://securetoken.google.com/demo-api-test", sub: uid, iat: now, auth_time: now, exp: now + 3600 })}.`;
}

test("signed-in sessions share one archive, take over guest files, and can be deleted", async () => {
  const listStories = async (token) => (await (await fetch(`${base}/api/creative/uploads?medium=story`, authed(token))).json()).items;
  const uploadStory = (token, name) => fetch(`${base}/api/creative/uploads?medium=story`, authed(token, {
    method: "POST", headers: { "Content-Type": "text/plain", "X-File-Name": name }, body: Buffer.from("a short story"),
  }));
  const idToken = emulatorIdToken(`uid-${Date.now()}`);

  // A guest saves a file, then signs in on the same browser: the file moves into the account.
  const guest = await newSession();
  assert.equal((await uploadStory(guest, "guest.txt")).status, 201);
  const signedIn = await fetch(`${base}/api/creative/session`, authed(guest, { headers: { "X-Firebase-Token": idToken } }));
  assert.equal(signedIn.status, 200);
  const { token: accountToken, accountType } = await signedIn.json();
  assert.equal(accountType, "firebase");
  assert.deepEqual((await listStories(accountToken)).map((item) => item.originalName), ["guest.txt"]);

  // Another device signing in to the same account sees the same archive.
  const otherDevice = await (await fetch(`${base}/api/creative/session`, { headers: { "X-Firebase-Token": idToken } })).json();
  assert.equal((await listStories(otherDevice.token)).length, 1);

  // A forged or expired token is refused.
  assert.equal((await fetch(`${base}/api/creative/session`, { headers: { "X-Firebase-Token": "not.a.token" } })).status, 401);

  // Deleting the account removes the archive; the old session no longer works.
  assert.equal((await fetch(`${base}/api/creative/account`, { method: "DELETE", headers: { "X-Firebase-Token": idToken } })).status, 200);
  assert.equal((await fetch(`${base}/api/creative/uploads?medium=story`, authed(accountToken))).status, 401);
  const fresh = await (await fetch(`${base}/api/creative/session`, { headers: { "X-Firebase-Token": idToken } })).json();
  assert.equal((await listStories(fresh.token)).length, 0);
});

test("new sessions are rate-limited per IP", async () => {
  let refused = 0;
  for (let i = 0; i < 10; i += 1) if ((await fetch(`${base}/api/creative/session`)).status === 429) refused += 1;
  assert.ok(refused > 0, "expected some session creations to be refused");
});

test("security and cache headers", async () => {
  const page = await fetch(`${base}/`);
  assert.match(page.headers.get("content-security-policy") || "", /frame-ancestors 'self'/);
  assert.equal(page.headers.get("x-frame-options"), "SAMEORIGIN");
  assert.equal(page.headers.get("cache-control"), "no-cache");
  const dataset = await fetch(`${base}/data/western_zodiac_signs.json`);
  assert.doesNotMatch(dataset.headers.get("cache-control") || "", /immutable/);
});

test("health check: JSON for scripts, a status page for people, nothing secret", async () => {
  const json = await fetch(`${base}/healthz`);
  assert.equal(json.status, 200);
  const report = await json.json();
  assert.equal(report.status, "ok");
  assert.equal(report.checks.database, "ok");
  assert.equal(typeof report.uptimeSeconds, "number");
  assert.equal(report.features.companion, "offline-notes");
  assert.equal(report.features.accounts, true);

  const page = await fetch(`${base}/healthz`, { headers: { Accept: "text/html" } });
  assert.match(page.headers.get("content-type") || "", /text\/html/);
  const html = await page.text();
  assert.match(html, /All systems go/);
  assert.match(html, /What’s switched on/);
  assert.equal((await (await fetch(`${base}/healthz?format=json`, { headers: { Accept: "text/html" } })).json()).status, "ok");
  for (const text of [JSON.stringify(report), html]) {
    assert.doesNotMatch(text, /gpt-oss|llama|flux|secret|token|api[_-]?key/i);
  }
});

test("status does not reveal the model name", async () => {
  const status = await (await fetch(`${base}/api/creative/status`, authed(statusToken))).json();
  assert.equal(status.providerConfigured, false);
  assert.equal("model" in status, false);
});
