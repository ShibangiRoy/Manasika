import { randomUUID } from "node:crypto";
import { readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { crisisReply, isConcernMessage, isCrisisMessage, isMedicalRequest, isPromptInjection, medicalReply, supportFooter } from "../shared/companionSafety.js";
import { companionCuratedReply, companionDatasetReply, companionModelReply, companionStyleExamples, responseWithoutFollowUp } from "./companion.mjs";
import { checkCompanionOutput, moderate } from "./guardrails.mjs";
import { clientIp, retryAfterSeconds, takeAll } from "./rateLimit.mjs";
import { allowedOrigins, limits, storageQuotaPerSession, storageQuotaTotal, trainingArtworkPerSession, cloudflareAccountId, cloudflareApiToken, companionGroqKey, companionModelApiUrl, creativeUploadsDir, distDir, generationLimitPerHour, maxCreativeUploadBytes, maxImageBytes, mimeTypes, retentionDays, textProviderKey, trainingMediaDir } from "./config.mjs";
import { creativeUploadDto, creativeUploadTypes, generateCreativeText, generateImage, mediaDto, storeTrainingExample, trainingEnabled } from "./creative.mjs";
import { deleteTrainingExamples, insertTrainingConsent, trainingDatabase } from "./database.mjs";
import { ensureSession, firebaseAccountId, readBinary, readJson, sendJson, sessionAccount } from "./http.mjs";
import { verifyFirebaseIdToken } from "./firebaseAuth.mjs";
import { healthPage, healthReport } from "./health.mjs";
import { deleteCommunityPostsFor, handleCommunity } from "./community.mjs";
import { deleteAccountRecords, countTrainingArtwork, sumUploadBytesForAccount, sumUploadBytesTotal, deleteCreativeUpload, deleteMedia, getCreativeUpload, getMedia, insertCreativeInput, insertCreativeUpload, listCreativeUploads, listMedia, renameCreativeUpload } from "./queries.mjs";

/**
 * Security headers for every response. Keep in sync with the static-site headers in render.yaml.
 * React sets inline style attributes, so style-src needs 'unsafe-inline'; scripts do not.
 */
const firebaseConnectSources = "https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://firebasestorage.googleapis.com https://www.googleapis.com";
const securityHeaders = {
  "Content-Security-Policy": [
    "default-src 'self'",
    // apis.google.com: Firebase Auth loads Google's iframe helper for the sign-in popup.
    "script-src 'self' https://apis.google.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https://images.unsplash.com",
    "media-src 'self' blob:",
    // Firebase Authentication and Firestore. CSP_CONNECT_EXTRA adds origins such as local emulators in tests.
    `connect-src 'self' ${firebaseConnectSources}${process.env.CSP_CONNECT_EXTRA ? ` ${process.env.CSP_CONNECT_EXTRA}` : ""}`,
    "frame-src 'self' https://*.firebaseapp.com https://*.web.app https://accounts.google.com",
    "frame-ancestors 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; "),
  "X-Frame-Options": "SAMEORIGIN",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(self), geolocation=(), payment=(), usb=(), interest-cohort=()",
  // Google sign-in opens a popup that reports back to this window; same-origin would sever it.
  "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
};

/** Only Vite's content-hashed build output may be cached forever; everything else must revalidate. */
function cacheControlFor(file) {
  const relative = path.relative(distDir, file).split(path.sep).join("/");
  if (relative.startsWith("assets/")) return "public, max-age=31536000, immutable";
  if (relative.startsWith("data/")) return "public, max-age=3600, must-revalidate";
  return "no-cache";
}

export async function handleRequest(req, res) {
  for (const [name, value] of Object.entries(securityHeaders)) res.setHeader(name, value);
  if (req.url === "/healthz" || req.url?.startsWith("/healthz?")) {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
    }
    // People get a status page; scripts and Render's health check get JSON. 503 only if the database is down.
    const report = healthReport();
    const status = report.status === "ok" ? 200 : 503;
    const wantsHtml = !req.url.includes("format=json") && String(req.headers.accept || "").includes("text/html");
    if (wantsHtml) {
      res.writeHead(status, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", Vary: "Accept" });
      return res.end(healthPage(report));
    }
    return sendJson(res, status, report);
  }
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = url.pathname;

  if (pathname.startsWith("/api/creative/") || pathname.startsWith("/api/community/")) {
    const origin = req.headers.origin;
    if (origin && !allowedOrigins.has(origin)) return sendJson(res, 403, { error: "This app origin is not allowed to use the media service." });
    if (origin) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, X-File-Name, X-Firebase-Token");
      res.setHeader("Access-Control-Max-Age", "600");
    }
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      return res.end();
    }
    if (req.method === "GET" && pathname === "/api/creative/session") {
      const session = await ensureSession(req);
      if (!session) return sendJson(res, 429, { error: "Too many new sessions from this network. Please try again later." });
      if (session.error) return sendJson(res, 401, { error: "Your sign-in has expired. Please log in again." });
      return sendJson(res, 200, { ready: true, accountType: session.accountType, token: session.token });
    }
    if (pathname.startsWith("/api/community/")) {
      try {
        return await handleCommunity(req, res, pathname);
      } catch (error) {
        console.warn("Community request failed:", error?.message || error);
        return sendJson(res, 502, { error: "The community is having trouble right now. Please try again in a moment." });
      }
    }
    // Account deletion: proves who's asking with a fresh Firebase ID token, then removes the archive.
    if (req.method === "DELETE" && pathname === "/api/creative/account") {
      const token = req.headers["x-firebase-token"];
      let claims = null;
      try { claims = typeof token === "string" ? await verifyFirebaseIdToken(token) : null; } catch { claims = null; }
      if (!claims) return sendJson(res, 401, { error: "Please log in again to delete your account." });
      await deleteCommunityPostsFor(claims.uid).catch((error) => console.warn("Could not remove community posts:", error?.message || error));
      const files = deleteAccountRecords(firebaseAccountId(claims.uid));
      await Promise.all(files.map((file) => rm(file, { force: true }).catch(() => {})));
      return sendJson(res, 200, { deleted: true });
    }
    const accountId = sessionAccount(req);
    if (!accountId) return sendJson(res, 401, { error: "Open Creative Space again to start a private archive session." });

    if (pathname === "/api/creative/uploads" && req.method === "GET") {
      const medium = url.searchParams.get("medium");
      if (!Object.hasOwn(creativeUploadTypes, medium)) return sendJson(res, 400, { error: "Choose Art, Music, or Stories to view its saved files." });
      return sendJson(res, 200, { items: listCreativeUploads.all(accountId, medium).map(creativeUploadDto) });
    }
    if (pathname === "/api/creative/uploads" && req.method === "POST") {
      const medium = url.searchParams.get("medium");
      if (!Object.hasOwn(creativeUploadTypes, medium)) return sendJson(res, 400, { error: "Choose Art, Music, or Stories for this upload." });
      let originalName = "";
      try { originalName = decodeURIComponent(String(req.headers["x-file-name"] || "")); } catch { return sendJson(res, 400, { error: "The filename could not be read." }); }
      // oxlint-disable-next-line no-control-regex -- stripping control characters is the point
      originalName = path.win32.basename(path.basename(originalName)).replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 240);
      const extension = path.extname(originalName).slice(1).toLowerCase();
      const fileType = creativeUploadTypes[medium][extension];
      const suppliedType = String(req.headers["content-type"] || "application/octet-stream").split(";")[0].trim().toLowerCase();
      if (!originalName || !fileType || (suppliedType !== "application/octet-stream" && !fileType.types.includes(suppliedType))) {
        return sendJson(res, 400, { error: medium === "image" ? "Upload a PNG, JPEG, WebP, or GIF image." : medium === "music" ? "Upload an MP3, WAV, M4A, AAC, FLAC, OGG, OPUS, or WEBM audio file." : "Upload a TXT, Markdown, PDF, DOCX, or RTF story file." });
      }
      if (!takeAll([{ key: `upload:session:${accountId}`, limit: limits.uploadsPerSession }])) {
        return sendJson(res, 429, { error: "You’ve uploaded a lot of files this hour. Please try again later." });
      }
      const declaredBytes = Number(req.headers["content-length"] || 0);
      const usedBytes = sumUploadBytesForAccount.get(accountId).bytes;
      if (usedBytes + declaredBytes > storageQuotaPerSession) {
        return sendJson(res, 413, { error: `Your private library is full (${Math.round(storageQuotaPerSession / 1024 / 1024)} MB). Download and remove some files to make space.` });
      }
      if (sumUploadBytesTotal.get().bytes + declaredBytes > storageQuotaTotal) {
        console.warn("Total upload storage quota reached; rejecting uploads.");
        return sendJson(res, 507, { error: "The file library is temporarily full. Please try again later." });
      }
      let bytes;
      try { bytes = await readBinary(req, Math.min(maxCreativeUploadBytes, storageQuotaPerSession - usedBytes)); } catch (error) {
        return sendJson(res, error.message.includes("upload limit") ? 413 : 400, { error: error.message });
      }
      const imageSignatures = {
        png: bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
        jpg: bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
        jpeg: bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
        webp: bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP",
        gif: bytes.subarray(0, 3).toString() === "GIF",
      };
      if (medium === "image" && !imageSignatures[extension]) return sendJson(res, 400, { error: "The uploaded file contents do not match its image type." });
      if (extension === "pdf" && bytes.subarray(0, 5).toString() !== "%PDF-") return sendJson(res, 400, { error: "The uploaded file contents do not match PDF format." });
      const id = randomUUID();
      const createdAt = new Date().toISOString();
      const displayName = path.basename(originalName, path.extname(originalName)).slice(0, 120) || "Untitled file";
      const filePath = path.join(creativeUploadsDir, `${id}.${extension}`);
      try {
        await writeFile(filePath, bytes, { flag: "wx" });
        insertCreativeUpload.run(id, accountId, medium, displayName, originalName, fileType.mime, bytes.length, filePath, createdAt, createdAt);
      } catch (error) {
        await rm(filePath, { force: true }).catch(() => {});
        console.warn("Creative upload could not be stored:", error?.message || error);
        return sendJson(res, 500, { error: "The file could not be saved to your private library." });
      }
      const record = getCreativeUpload.get(id, accountId);
      return sendJson(res, 201, { item: creativeUploadDto(record) });
    }
    const uploadFileMatch = /^\/api\/creative\/uploads\/([0-9a-f-]{36})\/file$/i.exec(pathname);
    if (uploadFileMatch && req.method === "GET") {
      const record = getCreativeUpload.get(uploadFileMatch[1], accountId);
      if (!record) return sendJson(res, 404, { error: "This file was not found in your private library." });
      try {
        const bytes = await readFile(record.file_path);
        const filename = encodeURIComponent(record.original_name).replace(/['()]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`).replace(/\*/g, "%2A");
        res.writeHead(200, { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename*=UTF-8''${filename}`, "Content-Length": bytes.length, "Cache-Control": "private, no-store" });
        return res.end(bytes);
      } catch {
        return sendJson(res, 404, { error: "This file is no longer available on the media service." });
      }
    }
    const uploadMatch = /^\/api\/creative\/uploads\/([0-9a-f-]{36})$/i.exec(pathname);
    if (uploadMatch && req.method === "PATCH") {
      let body;
      try { body = await readJson(req, 2_000); } catch (error) { return sendJson(res, 400, { error: error.message }); }
      // oxlint-disable-next-line no-control-regex -- stripping control characters is the point
      const displayName = typeof body.displayName === "string" ? body.displayName.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 120) : "";
      if (!displayName) return sendJson(res, 400, { error: "Enter a name up to 120 characters." });
      const existing = getCreativeUpload.get(uploadMatch[1], accountId);
      if (!existing) return sendJson(res, 404, { error: "This file was not found in your private library." });
      renameCreativeUpload.run(displayName, new Date().toISOString(), uploadMatch[1], accountId);
      return sendJson(res, 200, { item: creativeUploadDto(getCreativeUpload.get(uploadMatch[1], accountId)) });
    }
    if (uploadMatch && req.method === "DELETE") {
      const existing = getCreativeUpload.get(uploadMatch[1], accountId);
      if (!existing) return sendJson(res, 404, { error: "This file was not found in your private library." });
      await rm(existing.file_path, { force: true }).catch(() => {});
      deleteCreativeUpload.run(uploadMatch[1], accountId);
      return sendJson(res, 200, { deleted: true });
    }

    if (req.method === "GET" && pathname === "/api/creative/status") {
      return sendJson(res, 200, {
        providerConfigured: Boolean(cloudflareAccountId && cloudflareApiToken),
        textGenerationConfigured: Boolean(textProviderKey),
        companionModelConfigured: Boolean(companionGroqKey || companionModelApiUrl),
        archiveDays: retentionDays,
        generationLimitPerHour,
      });
    }
    if (req.method === "GET" && pathname === "/api/creative/training/consent") {
      return sendJson(res, 200, { enabled: trainingEnabled(accountId) });
    }
    if (req.method === "POST" && pathname === "/api/creative/training/consent") {
      let body;
      try { body = await readJson(req); } catch (error) { return sendJson(res, 400, { error: error.message }); }
      if (typeof body.enabled !== "boolean") return sendJson(res, 400, { error: "Choose whether to enable creative example sharing." });
      insertTrainingConsent.run(accountId, Number(body.enabled), new Date().toISOString());
      if (!body.enabled) {
        const records = trainingDatabase.prepare("SELECT asset_path FROM creative_training_examples WHERE account_id = ? AND asset_path IS NOT NULL").all(accountId);
        deleteTrainingExamples.run(accountId);
        await Promise.all(records.map((record) => rm(record.asset_path, { force: true }).catch(() => {})));
      }
      return sendJson(res, 200, { enabled: body.enabled, removed: !body.enabled });
    }
    if (req.method === "POST" && pathname === "/api/creative/training/artwork") {
      if (!trainingEnabled(accountId)) return sendJson(res, 403, { error: "Opt in to creative example sharing before storing artwork in the training database." });
      if (countTrainingArtwork.get(accountId).count >= trainingArtworkPerSession) return sendJson(res, 413, { error: `You can share up to ${trainingArtworkPerSession} artworks.` });
      let body;
      try { body = await readJson(req, 17_000_000); } catch (error) { return sendJson(res, 400, { error: error.message }); }
      const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
      const dataUrl = typeof body.data === "string" ? body.data : "";
      const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/.exec(dataUrl);
      if (!match || !prompt || prompt.length > 8_000) return sendJson(res, 400, { error: "Upload a PNG, JPEG, or WebP image with a short prompt." });
      const bytes = Buffer.from(match[2], "base64");
      if (!bytes.length || bytes.length > maxImageBytes) return sendJson(res, 400, { error: "Artwork must be smaller than 12 MB." });
      const signatures = {
        "image/png": bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
        "image/jpeg": bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
        "image/webp": bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP",
      };
      if (!signatures[match[1]]) return sendJson(res, 400, { error: "The uploaded file does not match its image type." });
      const id = randomUUID();
      const extension = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[match[1]];
      const assetPath = path.join(trainingMediaDir, `${id}.${extension}`);
      try {
        await writeFile(assetPath, bytes, { flag: "wx" });
        if (!storeTrainingExample(accountId, "image", "uploaded_artwork", prompt, "", assetPath)) {
          await rm(assetPath, { force: true });
          return sendJson(res, 500, { error: "The artwork could not be added to the training database." });
        }
        return sendJson(res, 201, { id, stored: true });
      } catch {
        await rm(assetPath, { force: true }).catch(() => {});
        return sendJson(res, 500, { error: "The artwork could not be added to the training database." });
      }
    }
    if (req.method === "POST" && pathname === "/api/creative/companion-reply") {
      let body;
      try { body = await readJson(req); } catch (error) { return sendJson(res, 400, { error: error.message }); }
      const message = typeof body.message === "string" ? body.message.trim() : "";
      if (!message || message.length > 4000) return sendJson(res, 400, { error: "Enter a message between 1 and 4,000 characters." });
      const reply = await companionReply(req, res, accountId, message, sanitizeHistory(body.history));
      if (reply === undefined) return; // a rate-limit response was already sent
      return sendJson(res, 200, reply);
    }
    if (req.method === "GET" && pathname === "/api/creative/media") {
      return sendJson(res, 200, { items: listMedia.all(accountId).map(mediaDto) });
    }
    if (req.method === "POST" && pathname === "/api/creative/inputs") {
      let body;
      try { body = await readJson(req, 40_000); } catch (error) { return sendJson(res, 400, { error: error.message }); }
      const medium = body.medium;
      const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
      const content = typeof body.content === "string" ? body.content.trim() : "";
      if (!["image", "music", "story"].includes(medium) || !prompt || prompt.length > 8_000 || content.length > 24_000) {
        return sendJson(res, 400, { error: "Creative input is incomplete or exceeds the allowed size." });
      }
      const id = randomUUID();
      const createdAt = new Date().toISOString();
      insertCreativeInput.run(id, accountId, medium, prompt, content, createdAt);
      storeTrainingExample(accountId, medium, "saved_input", prompt, content);
      return sendJson(res, 201, { id, stored: true, createdAt });
    }
    if (req.method === "POST" && pathname === "/api/creative/generate") {
      return generateImage(req, res, accountId);
    }
    if (req.method === "POST" && pathname === "/api/creative/generate-text") {
      return generateCreativeText(req, res, accountId);
    }
    const fileMatch = /^\/api\/creative\/media\/([0-9a-f-]{36})\/file$/i.exec(pathname);
    if (req.method === "GET" && fileMatch) {
      const record = getMedia.get(fileMatch[1], accountId);
      if (!record) return sendJson(res, 404, { error: "This saved image was not found in your archive." });
      try {
        const bytes = await readFile(record.file_path);
        res.writeHead(200, { "Content-Type": record.mime_type, "Content-Length": bytes.length, "Cache-Control": "private, max-age=3600" });
        return res.end(bytes);
      } catch {
        deleteMedia.run(record.id, accountId);
        return sendJson(res, 404, { error: "This saved image is no longer available." });
      }
    }
    const deleteMatch = /^\/api\/creative\/media\/([0-9a-f-]{36})$/i.exec(pathname);
    if (req.method === "DELETE" && deleteMatch) {
      const record = getMedia.get(deleteMatch[1], accountId);
      if (!record) return sendJson(res, 404, { error: "This saved image was not found in your archive." });
      await rm(record.file_path, { force: true }).catch(() => {});
      deleteMedia.run(record.id, accountId);
      return sendJson(res, 200, { deleted: true });
    }
    return sendJson(res, 404, { error: "Creative media endpoint not found." });
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    return res.end("Method not allowed");
  }
  let filePath;
  try {
    const decoded = decodeURIComponent(pathname);
    filePath = path.resolve(distDir, decoded === "/" ? "index.html" : `.${decoded}`);
  } catch {
    res.writeHead(400);
    return res.end("Bad request");
  }
  if (!filePath.startsWith(`${distDir}${path.sep}`)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }
  try {
    let file = filePath;
    let details;
    try { details = await stat(file); } catch {}
    if (!details?.isFile() && !path.extname(filePath)) file = path.join(distDir, "index.html");
    const content = await readFile(file);
    res.writeHead(200, { "Content-Type": mimeTypes.get(path.extname(file)) || "application/octet-stream", "Content-Length": content.length, "Cache-Control": cacheControlFor(file) });
    return res.end(req.method === "HEAD" ? undefined : content);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Not found");
  }
}

/**
 * Recent conversation sent by the browser: at most 8 turns and 6,000 characters, newest kept.
 * It is untrusted, so it is only ever shown to the model as quoted transcript data.
 */
function sanitizeHistory(history) {
  if (!Array.isArray(history)) return [];
  const turns = history
    .filter((turn) => turn && (turn.role === "user" || turn.role === "assistant") && typeof turn.text === "string" && turn.text.trim())
    .map((turn) => ({ role: turn.role, text: turn.text.trim().slice(0, 1_200) }))
    .slice(-8);
  let total = 0;
  const kept = [];
  for (const turn of turns.reverse()) {
    total += turn.text.length;
    if (total > 6_000) break;
    kept.unshift(turn);
  }
  return kept;
}

/** Guardrail pipeline for AI Companion. Returns the JSON body to send, or undefined after sending a 429. */
async function companionReply(req, res, accountId, message, history = []) {
  // 1. Fixed safety replies come first and are never rate-limited or sent to a model.
  if (isCrisisMessage(message)) return { reply: crisisReply, safety: "crisis" };
  if (isMedicalRequest(message)) return { reply: medicalReply, safety: "medical" };

  // 2. Cost and abuse limits (per session, per IP, global).
  const ip = clientIp(req);
  if (!takeAll([
    { key: `companion:session:${accountId}`, limit: limits.companionPerSession },
    { key: `companion:ip:${ip}`, limit: limits.companionPerIp },
    { key: "companion:global", limit: limits.companionGlobal },
  ])) {
    res.setHeader("Retry-After", String(retryAfterSeconds(`companion:session:${accountId}`)));
    sendJson(res, 429, { error: "You’ve sent a lot of messages this hour. Please take a short break and try again soon. If you need support right now, open Find Support." });
    return undefined;
  }

  // 3. Input moderation: catches self-harm phrasing the rules missed, and requests Manasika should not answer.
  const inputCheck = await moderate(message);
  if (!inputCheck.safe) {
    if (inputCheck.categories.includes("S11")) return { reply: crisisReply, safety: "crisis" };
    if (inputCheck.categories.includes("S6")) return { reply: medicalReply, safety: "medical" };
    return { reply: "I can’t help with that here. Manasika is a space for emotional wellbeing and student life, so I’m happy to talk about how you’re feeling, what’s on your mind, or what would help today.", safety: "refused" };
  }

  // 4. Retrieval. Prompt-injection attempts are answered without retrieved memory or examples.
  const injection = isPromptInjection(message);
  const curated = companionCuratedReply(message);
  const memoryReply = companionDatasetReply(message, curated);
  const styleExamples = injection ? "" : companionStyleExamples(message);

  // 5. Generation, then output guardrails (grounding, links, numbers, diagnosis, leaks) and moderation.
  let reply = null;
  const generated = await companionModelReply(message, injection ? "" : memoryReply, styleExamples, history);
  if (generated) {
    const checked = checkCompanionOutput(generated.reply, { sources: generated.sources });
    if (checked.reasons.length) console.warn(`Companion reply rejected by guardrails: ${checked.reasons.join(", ")}.`);
    if (checked.reply) {
      const outputCheck = await moderate(message, checked.reply);
      if (outputCheck.safe) reply = checked.reply;
      else console.warn(`Companion reply rejected by moderation: ${outputCheck.categories.join(", ")}.`);
    }
  }
  if (!reply && memoryReply) reply = responseWithoutFollowUp(memoryReply) || memoryReply;

  // 6. Concerning messages, or a conversation that recently touched on crisis, always point to support.
  const recentCrisis = history.slice(-6).some((turn) => turn.role === "user" && isCrisisMessage(turn.text));
  if (reply && (isConcernMessage(message) || recentCrisis) && !/findahelpline|14416|\b988\b|crisis line|emergency/i.test(reply)) {
    reply = `${reply}\n\n${supportFooter}`;
  }
  return { reply, safety: reply ? "ok" : "no-match" };
}
