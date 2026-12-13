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
