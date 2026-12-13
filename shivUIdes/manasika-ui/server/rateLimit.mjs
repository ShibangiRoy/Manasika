// In-memory fixed-window rate limiting. The API runs as a single process, so memory is
// the source of truth; counters reset on restart, which only ever makes limits looser.
import { trustProxy } from "./config.mjs";

const windows = new Map(); // key -> { count, resetAt }

/** Returns true and counts the hit when `key` is under `limit` for the current window. */
export function take(key, limit, windowMs = 60 * 60 * 1000) {
  const now = Date.now();
  const current = windows.get(key);
  if (!current || current.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

/**
 * Checks several limits at once and only counts the hit when all of them allow it,
 * so a request rejected by one limit does not use up the others.
 */
export function takeAll(rules) {
  const now = Date.now();
  for (const { key, limit } of rules) {
    const current = windows.get(key);
    if (current && current.resetAt > now && current.count >= limit) return false;
  }
  for (const { key, limit, windowMs } of rules) take(key, limit, windowMs);
  return true;
}

/** Seconds until the window for `key` resets (for Retry-After). */
export function retryAfterSeconds(key) {
  const current = windows.get(key);
  return current ? Math.max(1, Math.ceil((current.resetAt - Date.now()) / 1000)) : 60;
}

/**
 * Best-effort client IP. Behind Render's proxy (TRUST_PROXY=true) the first X-Forwarded-For
 * entry is the client. It can be spoofed, so per-IP limits are always paired with
 * per-session and global limits, which cannot.
 */
export function clientIp(req) {
  if (trustProxy) {
    const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
    if (forwarded) return forwarded;
  }
  return req.socket?.remoteAddress || "unknown";
}

setInterval(() => {
  const now = Date.now();
  for (const [key, value] of windows) if (value.resetAt <= now) windows.delete(key);
}, 10 * 60 * 1000).unref();
