import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { limits, sessionSecret, sessionTtlSeconds } from "./config.mjs";
import { verifyFirebaseIdToken } from "./firebaseAuth.mjs";
import { accountInsert, getAccount, mergeAccountArchive } from "./queries.mjs";
import { clientIp, takeAll } from "./rateLimit.mjs";

function sign(value) {
  return createHmac("sha256", sessionSecret).update(value).digest("base64url");
}

function signatureMatches(value, supplied) {
  const expected = Buffer.from(sign(value));
  const given = Buffer.from(supplied);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

function bearerToken(req) {
  const match = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || "");
  if (!match) return null;
  try { return decodeURIComponent(match[1]); } catch { return null; }
}

/**
 * Parses a session token. Current format: v2.<accountId>.<issuedAtSeconds>.<signature>.
 * The legacy format <accountId>.<signature> (no expiry) is only accepted when `allowLegacy`
 * is set, which /api/creative/session uses to upgrade old tokens without losing archives.
 */
function verifyToken(token, { allowLegacy = false } = {}) {
  if (!token) return null;
  const parts = token.split(".");
  if (parts[0] === "v2" && parts.length === 4) {
    const [, id, issuedAt, signature] = parts;
    const issued = Number(issuedAt);
    if (!Number.isInteger(issued) || !signatureMatches(`v2.${id}.${issuedAt}`, signature)) return null;
    const age = Math.floor(Date.now() / 1000) - issued;
    if (age < -300 || age > sessionTtlSeconds) return null;
    return id;
  }
  if (allowLegacy && parts.length === 2 && parts[0] && signatureMatches(parts[0], parts[1])) return parts[0];
  return null;
}

function issueToken(accountId) {
  const issuedAt = Math.floor(Date.now() / 1000);
  return encodeURIComponent(`v2.${accountId}.${issuedAt}.${sign(`v2.${accountId}.${issuedAt}`)}`);
}

export function sessionAccount(req, options) {
  const id = verifyToken(bearerToken(req), options);
  return id ? getAccount.get(id)?.id ?? null : null;
}

export function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}

export async function readJson(req, limit = 16_000) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > limit) throw new Error("Request is too large.");
  }
  try { return JSON.parse(raw || "{}"); } catch { throw new Error("Request JSON is invalid."); }
}

export async function readBinary(req, limit) {
  const declaredLength = Number(req.headers["content-length"] || 0);
  if (declaredLength > limit) throw new Error(`File is larger than the ${Math.floor(limit / 1024 / 1024)} MB upload limit.`);
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error(`File is larger than the ${Math.floor(limit / 1024 / 1024)} MB upload limit.`);
    chunks.push(chunk);
  }
  if (!size) throw new Error("Choose a file before uploading.");
  return Buffer.concat(chunks, size);
}

/**
 * Returns the caller's session with a freshly issued token (renewing expiry), or creates a new
 * anonymous account. Returns null when new-session limits are exceeded.
 */
/** Archive account id for a Firebase user. Stable across devices; contains no dots (tokens split on them). */
export function firebaseAccountId(uid) {
  return `fb_${uid}`;
}

/**
 * Returns a session for this browser. A valid Firebase ID token in X-Firebase-Token maps the
 * session to the person's account, so their archive and limits follow them across devices.
 * The first time a guest session signs in, its archive moves into the account.
 */
export async function ensureSession(req) {
  const current = sessionAccount(req, { allowLegacy: true });
  const firebaseToken = req.headers["x-firebase-token"];
  if (typeof firebaseToken === "string" && firebaseToken) {
    let claims = null;
    try { claims = await verifyFirebaseIdToken(firebaseToken); } catch { claims = null; }
    if (!claims) return { error: "invalid-account" };
    const accountId = firebaseAccountId(claims.uid);
    accountInsert.run(accountId, new Date().toISOString());
    if (current && current !== accountId && !current.startsWith("fb_")) mergeAccountArchive(current, accountId);
    return { accountId, token: issueToken(accountId), accountType: "firebase" };
  }
  // A signed-in session token without the Firebase token (signed out): start a fresh guest session.
  let accountId = current && !current.startsWith("fb_") ? current : null;
  if (!accountId) {
    const ip = clientIp(req);
    if (!takeAll([
      { key: `session:ip:${ip}`, limit: limits.sessionsPerIp },
      { key: "session:global", limit: limits.sessionsGlobal },
    ])) return null;
    accountId = randomUUID();
    accountInsert.run(accountId, new Date().toISOString());
  }
  return { accountId, token: issueToken(accountId), accountType: "anonymous-browser" };
}
