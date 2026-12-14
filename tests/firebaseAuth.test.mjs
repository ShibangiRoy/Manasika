// Firebase ID token verification (server/firebaseAuth.mjs): valid, expired, forged and wrong-project tokens.
import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { verifyFirebaseIdToken } from "../server/firebaseAuth.mjs";

const projectId = "manasika-test";
const now = 1_800_000_000;
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const attacker = generateKeyPairSync("rsa", { modulusLength: 2048 });
const keys = new Map([["key-1", publicKey]]);

function token(claims = {}, { kid = "key-1", key = privateKey, alg = "RS256" } = {}) {
  const header = Buffer.from(JSON.stringify({ alg, kid, typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({
    aud: projectId, iss: `https://securetoken.google.com/${projectId}`, sub: "uid-123",
    iat: now - 60, auth_time: now - 120, exp: now + 3000, email: "asha@example.com", email_verified: true, ...claims,
  })).toString("base64url");
  const signature = alg === "none" ? "" : sign("RSA-SHA256", Buffer.from(`${header}.${payload}`), key).toString("base64url");
  return `${header}.${payload}.${signature}`;
}

const verifyOptions = { projectId, keys, now, emulator: false };

test("a valid token returns the account", async () => {
  assert.deepEqual(await verifyFirebaseIdToken(token(), verifyOptions), { uid: "uid-123", email: "asha@example.com", emailVerified: true, name: null });
});

test("expired tokens are rejected", async () => {
  assert.equal(await verifyFirebaseIdToken(token({ exp: now - 1 }), verifyOptions), null);
});

test("tokens signed with another key are rejected", async () => {
  assert.equal(await verifyFirebaseIdToken(token({}, { key: attacker.privateKey }), verifyOptions), null);
  assert.equal(await verifyFirebaseIdToken(token({}, { kid: "unknown" }), verifyOptions), null);
});

test("tampered claims break the signature", async () => {
  const [header, , signature] = token().split(".");
  const forged = Buffer.from(JSON.stringify({ aud: projectId, iss: `https://securetoken.google.com/${projectId}`, sub: "someone-else", iat: now, auth_time: now, exp: now + 3000 })).toString("base64url");
  assert.equal(await verifyFirebaseIdToken(`${header}.${forged}.${signature}`, verifyOptions), null);
});

test("tokens for another project or issuer are rejected", async () => {
  assert.equal(await verifyFirebaseIdToken(token({ aud: "other-project" }), verifyOptions), null);
  assert.equal(await verifyFirebaseIdToken(token({ iss: "https://securetoken.google.com/other-project" }), verifyOptions), null);
  assert.equal(await verifyFirebaseIdToken(token({ sub: "" }), verifyOptions), null);
  assert.equal(await verifyFirebaseIdToken(token({ iat: now + 3600 }), verifyOptions), null);
});

test("unsigned tokens are accepted only from the emulator", async () => {
  const unsigned = token({}, { alg: "none" });
  assert.equal(await verifyFirebaseIdToken(unsigned, verifyOptions), null);
  assert.equal((await verifyFirebaseIdToken(unsigned, { ...verifyOptions, emulator: true }))?.uid, "uid-123");
});

test("garbage and missing configuration return null", async () => {
  for (const bad of ["", "abc", "a.b.c", null, 42, "x".repeat(5000)]) {
    assert.equal(await verifyFirebaseIdToken(bad, verifyOptions), null);
  }
  assert.equal(await verifyFirebaseIdToken(token(), { ...verifyOptions, projectId: "" }), null);
});
