// Minimal Firestore admin client over the REST API, with no dependencies (node:crypto only).
// Used for the moderated community, whose posts browsers can read but never write.
//
// Production: FIREBASE_SERVICE_ACCOUNT holds the service-account JSON (a Render secret).
// Development and tests: FIRESTORE_EMULATOR_HOST points at the emulator, which accepts
// "Bearer owner" as an admin credential.
import { createSign } from "node:crypto";

const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST || "";
let serviceAccount = null;
try {
  serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT) : null;
} catch {
  console.warn("FIREBASE_SERVICE_ACCOUNT is not valid JSON; the shared community stays off.");
}

const projectId = process.env.FIREBASE_PROJECT_ID || serviceAccount?.project_id || "";

/** True when the server can write to Firestore. */
export const firestoreAdminEnabled = Boolean(projectId && (emulatorHost || (serviceAccount?.client_email && serviceAccount?.private_key)));

const documentsBase = emulatorHost
  ? `http://${emulatorHost}/v1/projects/${projectId}/databases/(default)/documents`
  : `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;

let cachedToken = null; // { token, expiresAt }

async function accessToken() {
  if (emulatorHost) return "owner";
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.token;
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({
    iss: serviceAccount.client_email,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: serviceAccount.token_uri || "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(serviceAccount.private_key, "base64url");
  const response = await fetch(serviceAccount.token_uri || "https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${signature}` }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Could not get a Firestore access token (${response.status}).`);
  const { access_token: token, expires_in: expiresIn } = await response.json();
  cachedToken = { token, expiresAt: Date.now() + Number(expiresIn || 3600) * 1000 };
  return token;
}

/** Plain JS values ⇄ Firestore REST values (strings, numbers, booleans and null are enough here). */
function encodeValue(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  return { stringValue: String(value) };
}

function decodeValue(value) {
  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return value.doubleValue;
  if ("booleanValue" in value) return value.booleanValue;
  return null;
}

const encodeFields = (data) => Object.fromEntries(Object.entries(data).map(([key, value]) => [key, encodeValue(value)]));
const decodeFields = (fields = {}) => Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, decodeValue(value)]));

async function request(path, init = {}) {
  // Collection methods such as ":runQuery" attach to the documents root without a slash.
  const response = await fetch(path.startsWith(":") ? `${documentsBase}${path}` : `${documentsBase}/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json", ...init.headers },
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw Object.assign(new Error(`Firestore request failed (${response.status}).`), { status: response.status });
  return response.status === 204 ? {} : response.json();
}

export async function getDocument(path) {
  const document = await request(path);
  return document ? decodeFields(document.fields) : null;
}

/** Creates a document. Returns false (instead of failing) when it already exists. */
export async function createDocument(collection, id, data) {
  try {
    await request(`${collection}?documentId=${encodeURIComponent(id)}`, { method: "POST", body: JSON.stringify({ fields: encodeFields(data) }) });
    return true;
  } catch (error) {
    if (error.status === 409) return false;
    throw error;
  }
}

/** Updates only the given fields. */
export async function updateDocument(path, data) {
  const mask = Object.keys(data).map((field) => `updateMask.fieldPaths=${encodeURIComponent(field)}`).join("&");
  return request(`${path}?${mask}&currentDocument.exists=true`, { method: "PATCH", body: JSON.stringify({ fields: encodeFields(data) }) });
}

export async function deleteDocument(path) {
  return request(path, { method: "DELETE" });
}

/** Ids of documents in a top-level collection whose `field` equals `value`. */
export async function queryIds(collection, field, value) {
  const results = await request(":runQuery", {
    method: "POST",
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: collection }], where: { fieldFilter: { field: { fieldPath: field }, op: "EQUAL", value: encodeValue(value) } }, limit: 500 } }),
  });
  return (results ?? []).filter((row) => row.document).map((row) => row.document.name.split("/").pop());
}
