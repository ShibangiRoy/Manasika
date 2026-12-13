import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { sessionSecret } from "./config.mjs";
import { accountInsert, getAccount } from "./queries.mjs";

function signSession(accountId) {
  return createHmac("sha256", sessionSecret).update(accountId).digest("base64url");
}

export function sessionAccount(req) {
  const authorization = req.headers.authorization || "";
  const match = /^Bearer\s+(.+)$/i.exec(authorization);
  if (!match) return null;
  let value;
  try { value = decodeURIComponent(match[1]); } catch { return null; }
  const separator = value.lastIndexOf(".");
  if (separator < 1) return null;
  const id = value.slice(0, separator);
  const supplied = Buffer.from(value.slice(separator + 1));
  const expected = Buffer.from(signSession(id));
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
  return getAccount.get(id)?.id ?? null;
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
  if (declaredLength > limit) throw new Error("File is larger than the 25 MB upload limit.");
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error("File is larger than the 25 MB upload limit.");
    chunks.push(chunk);
  }
  if (!size) throw new Error("Choose a file before uploading.");
  return Buffer.concat(chunks, size);
}

export async function ensureSession(req) {
  let accountId = sessionAccount(req);
  if (!accountId) {
    accountId = randomUUID();
    accountInsert.run(accountId, new Date().toISOString());
  }
  return { accountId, token: encodeURIComponent(`${accountId}.${signSession(accountId)}`) };
}
