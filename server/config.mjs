import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

// server/ lives one level below the app root, which holds .env, dist/, data/ and the datasets.
export const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

try {
  const envText = await readFile(path.join(appRoot, ".env"), "utf8");
  for (const line of envText.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
  }
} catch { /* A local .env file is optional. */ }

export const distDir = path.resolve(process.env.MANASIKA_DIST_DIR || path.join(appRoot, "dist"));

const dataDir = path.resolve(process.env.MANASIKA_MEDIA_DATA_DIR || path.join(appRoot, "data"));

export const mediaDir = path.join(dataDir, "media");

export const creativeUploadsDir = path.join(dataDir, "creative-uploads");

export const trainingMediaDir = path.join(dataDir, "training-media");

export const dbPath = path.resolve(process.env.MANASIKA_MEDIA_DB_PATH || path.join(dataDir, "creative.sqlite"));

export const trainingDbPath = path.resolve(process.env.MANASIKA_TRAINING_DB_PATH || path.join(dataDir, "creative-training.sqlite"));

export const port = Number(process.env.PORT || 4174);

export const host = process.env.HOST || (process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1");

export const retentionDays = Math.min(90, Math.max(1, Number(process.env.MEDIA_RETENTION_DAYS || 30)));

export const generationLimitPerHour = Math.min(10, Math.max(1, Number(process.env.MEDIA_GENERATIONS_PER_HOUR || 3)));

export const globalGenerationLimitPerHour = Math.min(100, Math.max(1, Number(process.env.MEDIA_GLOBAL_GENERATIONS_PER_HOUR || 20)));

export const maxImageBytes = 12 * 1024 * 1024;

export const maxCreativeUploadBytes = 25 * 1024 * 1024;

export const cloudflarePromptPrefix = "Create an original image from this brief: ";

export const cloudflarePromptDirection = " Visual direction: polished and gently uplifting, with a clear focal point, soft natural light, refined detail, and balanced composition. Blend sapphire blue and turquoise with warm cottagecore accents only where they suit the requested subject. Keep the requested subject central and include no lettering or logos.";

export const maxCloudflarePromptLength = 2048;

export const sessionSecret = process.env.MEDIA_SESSION_SECRET || (process.env.NODE_ENV === "production" ? "" : randomBytes(32).toString("base64url"));

export const cloudflareAccountId = (process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();

export const cloudflareApiToken = (process.env.CLOUDFLARE_API_TOKEN || "").trim();

export const imageModel = (process.env.CLOUDFLARE_IMAGE_MODEL || "@cf/black-forest-labs/flux-1-schnell").trim();

export const textProviderKey = process.env.GROQ_API_KEY || "";

export const textProviderModel = process.env.GROQ_TEXT_MODEL || "openai/gpt-oss-20b";

export const companionGroqKey = process.env.COMPANION_GROQ_API_KEY || textProviderKey;

export const companionGroqModel = process.env.COMPANION_GROQ_MODEL || "openai/gpt-oss-20b";

export const companionModelApiUrl = process.env.COMPANION_MODEL_API_URL || "";

/** Cloudflare API base (overridable for tests). */
export const cloudflareApiBaseUrl = (process.env.CLOUDFLARE_API_BASE_URL || "https://api.cloudflare.com/client/v4").replace(/\/$/, "");

/** OpenAI-compatible Groq endpoint. Overridable for tests or a compatible proxy. */
export const groqApiBaseUrl = (process.env.GROQ_API_BASE_URL || "https://api.groq.com/openai/v1").replace(/\/$/, "");

/** Shared secret sent to the optional LoRA companion service (must match its COMPANION_MODEL_API_TOKEN). */
export const companionModelApiToken = process.env.COMPANION_MODEL_API_TOKEN || "";

/**
 * Groq safety model for content moderation, or "off". Policy-following models (openai/gpt-oss-safeguard-20b)
 * and Llama Guard models are both supported. Falls back to rule-based guardrails when unavailable.
 * (Groq retired meta-llama/llama-guard-4-12b on 2026-03-05.)
 */
export const moderationModel = (process.env.MODERATION_MODEL || "openai/gpt-oss-safeguard-20b").trim();

/** Trust X-Forwarded-For for client IPs (set on Render and behind other reverse proxies). */
export const trustProxy = /^(1|true|yes)$/i.test(process.env.TRUST_PROXY || "");

function limitFromEnv(name, fallback, min = 1, max = 100_000) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? Math.min(max, Math.max(min, Math.floor(value))) : fallback;
}

/** Hourly request limits. Each endpoint has per-session, per-IP and global caps. */
export const limits = {
  companionPerSession: limitFromEnv("COMPANION_MESSAGES_PER_HOUR", 60),
  companionPerIp: limitFromEnv("COMPANION_MESSAGES_PER_IP_PER_HOUR", 120),
  companionGlobal: limitFromEnv("COMPANION_GLOBAL_MESSAGES_PER_HOUR", 1_500),
  textPerSession: limitFromEnv("TEXT_GENERATIONS_PER_HOUR", 10),
  textPerIp: limitFromEnv("TEXT_GENERATIONS_PER_IP_PER_HOUR", 20),
  textGlobal: limitFromEnv("TEXT_GLOBAL_GENERATIONS_PER_HOUR", 200),
  imagePerIp: limitFromEnv("MEDIA_GENERATIONS_PER_IP_PER_HOUR", 6),
  sessionsPerIp: limitFromEnv("SESSIONS_PER_IP_PER_HOUR", 20),
  sessionsGlobal: limitFromEnv("SESSIONS_GLOBAL_PER_HOUR", 600),
  uploadsPerSession: limitFromEnv("UPLOADS_PER_HOUR", 30),
};

/** Storage quotas in bytes. */
export const storageQuotaPerSession = limitFromEnv("STORAGE_QUOTA_MB_PER_SESSION", 100, 1, 10_000) * 1024 * 1024;
export const storageQuotaTotal = limitFromEnv("STORAGE_QUOTA_MB_TOTAL", 2_048, 10, 1_000_000) * 1024 * 1024;
export const trainingArtworkPerSession = limitFromEnv("TRAINING_ARTWORK_PER_SESSION", 20);

/** Session tokens expire after this many days without the app being opened (each visit renews them). */
export const sessionTtlSeconds = limitFromEnv("SESSION_TTL_DAYS", 90, 1, 3_650) * 24 * 60 * 60;

/** Anonymous accounts with no saved data are deleted after this many days. */
export const emptyAccountRetentionDays = limitFromEnv("EMPTY_ACCOUNT_RETENTION_DAYS", 7, 1, 3_650);

export const allowedOrigins = new Set((process.env.CREATIVE_MEDIA_ALLOWED_ORIGINS || "http://localhost:4173,http://127.0.0.1:4173,http://localhost:8443,http://127.0.0.1:8443")
  .split(",").map((origin) => origin.trim()).filter(Boolean));

export const mimeTypes = new Map([
  [".html", "text/html; charset=utf-8"], [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"], [".json", "application/json; charset=utf-8"],
  [".svg", "image/svg+xml"], [".webp", "image/webp"], [".png", "image/png"],
  [".jpg", "image/jpeg"], [".jpeg", "image/jpeg"], [".txt", "text/plain; charset=utf-8"],
]);

if (!sessionSecret) {
  throw new Error("MEDIA_SESSION_SECRET must be configured for production.");
}
