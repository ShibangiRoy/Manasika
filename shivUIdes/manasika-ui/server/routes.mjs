import { randomUUID } from "node:crypto";
import { readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { companionCuratedReply, companionDatasetReply, companionModelReply, companionStyleExamples, medicalBoundaryPattern, responseWithoutFollowUp, urgentSupportPattern } from "./companion.mjs";
import { allowedOrigins, cloudflareAccountId, cloudflareApiToken, companionGroqKey, companionModelApiUrl, creativeUploadsDir, distDir, generationLimitPerHour, imageModel, maxCreativeUploadBytes, maxImageBytes, mimeTypes, retentionDays, textProviderKey, trainingMediaDir } from "./config.mjs";
import { creativeUploadDto, creativeUploadTypes, generateCreativeText, generateImage, mediaDto, removeExpiredMedia, storeTrainingExample, trainingEnabled } from "./creative.mjs";
import { deleteTrainingExamples, insertTrainingConsent, trainingDatabase } from "./database.mjs";
import { ensureSession, readBinary, readJson, sendJson, sessionAccount } from "./http.mjs";
import { deleteCreativeUpload, deleteMedia, getCreativeUpload, getMedia, insertCreativeInput, insertCreativeUpload, listCreativeUploads, listMedia, renameCreativeUpload } from "./queries.mjs";

export async function handleRequest(req, res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  if (req.url === "/healthz") {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
    }
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
    return res.end("ok");
  }
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = url.pathname;

  if (pathname.startsWith("/api/creative/")) {
    const origin = req.headers.origin;
    if (origin && !allowedOrigins.has(origin)) return sendJson(res, 403, { error: "This app origin is not allowed to use the media service." });
    if (origin) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, X-File-Name");
      res.setHeader("Access-Control-Max-Age", "600");
    }
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      return res.end();
    }
    await removeExpiredMedia();
    if (req.method === "GET" && pathname === "/api/creative/session") {
      const session = await ensureSession(req);
      return sendJson(res, 200, { ready: true, accountType: "anonymous-browser", token: session.token });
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
      originalName = path.win32.basename(path.basename(originalName)).replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 240);
      const extension = path.extname(originalName).slice(1).toLowerCase();
      const fileType = creativeUploadTypes[medium][extension];
      const suppliedType = String(req.headers["content-type"] || "application/octet-stream").split(";")[0].trim().toLowerCase();
      if (!originalName || !fileType || (suppliedType !== "application/octet-stream" && !fileType.types.includes(suppliedType))) {
        return sendJson(res, 400, { error: medium === "image" ? "Upload a PNG, JPEG, WebP, or GIF image." : medium === "music" ? "Upload an MP3, WAV, M4A, AAC, FLAC, OGG, OPUS, or WEBM audio file." : "Upload a TXT, Markdown, PDF, DOCX, or RTF story file." });
      }
      let bytes;
      try { bytes = await readBinary(req, maxCreativeUploadBytes); } catch (error) {
        return sendJson(res, error.message.includes("25 MB") ? 413 : 400, { error: error.message });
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
        model: imageModel,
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
      const isSafetyReply = urgentSupportPattern.test(message) || medicalBoundaryPattern.test(message);
      const curatedReply = isSafetyReply ? null : companionCuratedReply(message);
      const memoryReply = companionDatasetReply(message, curatedReply);
      const styleExamples = isSafetyReply ? "" : companionStyleExamples(message);
      const generatedReply = isSafetyReply ? null : await companionModelReply(message, memoryReply, styleExamples);
      const fallbackReply = memoryReply ? responseWithoutFollowUp(memoryReply) || memoryReply : null;
      return sendJson(res, 200, { reply: generatedReply || fallbackReply });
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
    res.writeHead(200, { "Content-Type": mimeTypes.get(path.extname(file)) || "application/octet-stream", "Content-Length": content.length, "Cache-Control": file.endsWith("index.html") ? "no-cache" : "public, max-age=31536000, immutable" });
    return res.end(req.method === "HEAD" ? undefined : content);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Not found");
  }
}
