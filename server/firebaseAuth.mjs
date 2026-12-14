// Verifies Firebase Authentication ID tokens without any dependencies (node:crypto only), following
// https://firebase.google.com/docs/auth/admin/verify-id-tokens#verify_id_tokens_using_a_third-party_jwt_library
//
// Needs only FIREBASE_PROJECT_ID — no service-account key. When FIREBASE_AUTH_EMULATOR_HOST is set
// (local development and tests), the emulator's unsigned tokens are accepted, as the Admin SDK does.
import { createPublicKey, verify } from "node:crypto";

const JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const CLOCK_SKEW_SECONDS = 300;

let cachedKeys = null; // { keys: Map<kid, KeyObject>, expiresAt: number }

function base64UrlJson(segment) {
  return JSON.parse(Buffer.from(segment, "base64url").toString("utf8"));
}

/** Google's current signing keys, cached for as long as its Cache-Control allows. */
async function googleKeys(fetchImpl = fetch) {
  if (cachedKeys && cachedKeys.expiresAt > Date.now()) return cachedKeys.keys;
  const response = await fetchImpl(JWKS_URL);
  if (!response.ok) throw new Error(`Could not load Firebase signing keys (${response.status}).`);
  const maxAge = Number(/max-age=(\d+)/.exec(response.headers.get("cache-control") ?? "")?.[1] ?? 3600);
  const { keys } = await response.json();
  const map = new Map(keys.map((jwk) => [jwk.kid, createPublicKey({ key: jwk, format: "jwk" })]));
  cachedKeys = { keys: map, expiresAt: Date.now() + Math.min(maxAge, 6 * 3600) * 1000 };
  return map;
}

/**
 * Returns the token's claims ({ uid, email, ... }) when it is a valid ID token for this project,
 * otherwise null. Never throws for a bad token; throws only when Google's keys can't be fetched.
 *
 * Options (for tests): projectId, emulator, keys (Map of kid → KeyObject), now (seconds).
 */
export async function verifyFirebaseIdToken(token, options = {}) {
  const projectId = options.projectId ?? process.env.FIREBASE_PROJECT_ID;
  const emulator = options.emulator ?? Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST);
  if (!projectId || typeof token !== "string" || token.length > 4096) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  let header, payload;
  try {
    header = base64UrlJson(parts[0]);
    payload = base64UrlJson(parts[1]);
  } catch {
    return null;
  }

  const now = options.now ?? Math.floor(Date.now() / 1000);
  const claimsOk =
    payload.aud === projectId &&
    payload.iss === `https://securetoken.google.com/${projectId}` &&
    typeof payload.sub === "string" && payload.sub.length > 0 && payload.sub.length <= 128 &&
    Number(payload.exp) > now &&
    Number(payload.iat) <= now + CLOCK_SKEW_SECONDS &&
    Number(payload.auth_time) <= now + CLOCK_SKEW_SECONDS;
  if (!claimsOk) return null;

  if (emulator && header.alg === "none") return claimsFrom(payload);
  if (header.alg !== "RS256" || typeof header.kid !== "string") return null;

  const keys = options.keys ?? await googleKeys(options.fetch);
  const key = keys.get(header.kid);
  if (!key) return null;
  const signed = Buffer.from(`${parts[0]}.${parts[1]}`);
  const valid = verify("RSA-SHA256", signed, key, Buffer.from(parts[2], "base64url"));
  return valid ? claimsFrom(payload) : null;
}

function claimsFrom(payload) {
  return {
    uid: payload.sub,
    email: typeof payload.email === "string" ? payload.email : null,
    emailVerified: payload.email_verified === true,
    name: typeof payload.name === "string" ? payload.name : null,
  };
}

export const firebaseAuthEnabled = () => Boolean(process.env.FIREBASE_PROJECT_ID);
