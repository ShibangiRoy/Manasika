import { randomUUID } from "node:crypto";
import { rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { supportStopWords } from "./companion.mjs";
import { cloudflareAccountId, cloudflareApiToken, cloudflarePromptDirection, cloudflarePromptPrefix, generationLimitPerHour, globalGenerationLimitPerHour, imageModel, maxCloudflarePromptLength, maxImageBytes, mediaDir, retentionDays, textProviderKey, textProviderModel, trainingMediaDir } from "./config.mjs";
import { database, getTrainingConsent, insertTrainingExample, listTrainingExamples } from "./database.mjs";
import { readJson, sendJson } from "./http.mjs";
import { countGlobalRecent, countRecent, insertCreativeInput, insertMedia } from "./queries.mjs";

export const creativeUploadTypes = {
  image: {
    png: { mime: "image/png", types: ["image/png"] },
    jpg: { mime: "image/jpeg", types: ["image/jpeg"] },
    jpeg: { mime: "image/jpeg", types: ["image/jpeg"] },
    webp: { mime: "image/webp", types: ["image/webp"] },
    gif: { mime: "image/gif", types: ["image/gif"] },
  },
  music: {
    txt: { mime: "text/plain", types: ["text/plain"] },
    mp3: { mime: "audio/mpeg", types: ["audio/mpeg", "audio/mp3"] },
    wav: { mime: "audio/wav", types: ["audio/wav", "audio/x-wav"] },
    m4a: { mime: "audio/mp4", types: ["audio/mp4", "audio/x-m4a"] },
    aac: { mime: "audio/aac", types: ["audio/aac", "audio/mp4"] },
    flac: { mime: "audio/flac", types: ["audio/flac", "audio/x-flac"] },
    ogg: { mime: "audio/ogg", types: ["audio/ogg", "application/ogg"] },
    opus: { mime: "audio/ogg", types: ["audio/ogg", "audio/opus"] },
    webm: { mime: "audio/webm", types: ["audio/webm"] },
  },
  story: {
    txt: { mime: "text/plain", types: ["text/plain"] },
    md: { mime: "text/markdown", types: ["text/markdown", "text/plain"] },
    pdf: { mime: "application/pdf", types: ["application/pdf"] },
    docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", types: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"] },
    rtf: { mime: "application/rtf", types: ["application/rtf", "text/rtf"] },
  },
};

export function creativeUploadDto(row) {
  return {
    id: row.id,
    medium: row.medium,
    displayName: row.display_name,
    originalName: row.original_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function trainingEnabled(accountId) {
  return getTrainingConsent.get(accountId)?.enabled === 1;
}

function redactTrainingText(value) {
  return value.replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[email]")
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, "[link]")
    .replace(/(?:\+?\d[\d\s().-]{7,}\d)/g, "[phone]")
    .replace(/\s+/g, " ").trim();
}

function trainingInspiration(medium, prompt, accountId) {
  const terms = new Set((prompt.toLowerCase().match(/[a-z]{3,}/g) || []).filter((word) => !supportStopWords.has(word)));
  if (!terms.size) return "";
  return listTrainingExamples.all(medium, accountId)
    .map((example) => {
      const text = redactTrainingText(`${example.prompt} ${example.content}`).slice(0, 700);
      const exampleTerms = new Set((text.toLowerCase().match(/[a-z]{3,}/g) || []).filter((word) => !supportStopWords.has(word)));
      const overlap = [...terms].filter((term) => exampleTerms.has(term)).length;
      return { text, score: overlap / terms.size };
    })
    .filter((example) => example.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((example) => example.text.slice(0, 220))
    .join("\n");
}

export function storeTrainingExample(accountId, medium, source, prompt, content = "", assetPath = null) {
  if (!trainingEnabled(accountId)) return false;
  const safePrompt = redactTrainingText(prompt).slice(0, 8_000);
  const safeContent = redactTrainingText(content).slice(0, 24_000);
  if (!safePrompt || (!safeContent && !assetPath)) return false;
  try {
    insertTrainingExample.run(randomUUID(), accountId, medium, source, safePrompt, safeContent, assetPath, new Date().toISOString());
    return true;
  } catch (error) {
    console.warn("Could not update the opt-in creative example database:", error?.message || error);
    return false;
  }
}

export async function removeExpiredMedia() {
  const expired = database.prepare("SELECT id, file_path FROM creative_media WHERE expires_at <= ?").all(new Date().toISOString());
  if (!expired.length) return;
  const remove = database.prepare("DELETE FROM creative_media WHERE id = ?");
  for (const item of expired) {
    await rm(item.file_path, { force: true }).catch(() => {});
    remove.run(item.id);
  }
}

export function mediaDto(row) {
  return {
    id: row.id,
    prompt: row.prompt,
    model: row.model,
    mimeType: row.mime_type,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    url: `/api/creative/media/${row.id}/file`,
  };
}

export async function generateImage(req, res, accountId) {
  if (!cloudflareAccountId || !cloudflareApiToken) {
    return sendJson(res, 503, { error: "Image generation needs CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN on the server." });
  }
  let body;
  try { body = await readJson(req); } catch (error) { return sendJson(res, 400, { error: error.message }); }
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (prompt.length < 20 || prompt.length > maxCloudflarePromptLength) {
    return sendJson(res, 400, { error: `Use an image prompt between 20 and ${maxCloudflarePromptLength} characters.` });
  }
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  if (countRecent.get(accountId, hourAgo).count >= generationLimitPerHour) {
    return sendJson(res, 429, { error: "You have reached the image-generation limit for this hour. Try again later." });
  }
  if (countGlobalRecent.get(hourAgo).count >= globalGenerationLimitPerHour) {
    return sendJson(res, 429, { error: "The image service is busy right now. Please try again later." });
  }

  const inspiration = trainingInspiration("image", prompt, accountId);
  const inspirationText = inspiration ? ` Use these opt-in community examples only for broad visual inspiration; do not reproduce details: ${inspiration}.` : "";
  const styledPrompt = `${cloudflarePromptPrefix}${prompt}${inspirationText}${cloudflarePromptDirection}`;
  const providerPrompt = styledPrompt.length <= maxCloudflarePromptLength ? styledPrompt : prompt;
  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cloudflareAccountId)}/ai/run/${imageModel}`;

  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${cloudflareApiToken}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        prompt: providerPrompt,
        steps: 4,
      }),
      signal: AbortSignal.timeout(120_000),
    });
  } catch {
    return sendJson(res, 502, { error: "Cloudflare Workers AI could not be reached. Please try again." });
  }
  if (!response.ok) {
    console.warn(`Cloudflare Workers AI image request failed with HTTP ${response.status}.`);
    const providerErrorBody = await response.clone().json().catch(() => null);
    const providerMessages = [
      ...(Array.isArray(providerErrorBody?.errors) ? providerErrorBody.errors : []),
      ...(Array.isArray(providerErrorBody?.messages) ? providerErrorBody.messages : []),
    ];
    const providerDetail = providerMessages
      .map((entry) => typeof entry === "string" ? entry : typeof entry?.message === "string" ? entry.message : "")
      .filter(Boolean)
      .join(" ")
      .slice(0, 360);
    const cloudflareErrors = {
      400: "Cloudflare rejected the image prompt or model settings. Check the prompt and image model.",
      401: "Cloudflare rejected the API token. Check the token and configured account ID.",
      403: "This Cloudflare token or account is not permitted to use Workers AI. Check Workers AI permissions and usage limits.",
      404: `Cloudflare could not find image model ${imageModel}. Check CLOUDFLARE_IMAGE_MODEL and the account ID.`,
      429: "Cloudflare Workers AI is rate-limited or its daily free allocation is exhausted. Try again later.",
    };
    const summary = cloudflareErrors[response.status] || `Cloudflare Workers AI failed (HTTP ${response.status}). Check the token, account ID, model, and daily usage.`;
    return sendJson(res, 502, { error: providerDetail ? `${summary} ${providerDetail}` : summary });
  }

  let providerResult;
  try {
    providerResult = await response.json();
  } catch {
    return sendJson(res, 502, { error: "Cloudflare returned an unreadable image response." });
  }
  const encodedImage = providerResult?.result?.image;
  if (typeof encodedImage !== "string" || !/^[A-Za-z0-9+/]+={0,2}$/.test(encodedImage)) {
    return sendJson(res, 502, { error: "Cloudflare did not return a valid generated image." });
  }
  const bytes = Buffer.from(encodedImage, "base64");
  if (bytes.length > maxImageBytes) return sendJson(res, 502, { error: "The generated image was too large to archive." });
  if (!bytes.length) return sendJson(res, 502, { error: "The generated image was empty." });

  const id = randomUUID();
  const mimeType = "image/jpeg";
  const filePath = path.join(mediaDir, `${id}.jpg`);
  try {
    await writeFile(filePath, bytes, { flag: "wx" });
    const createdAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000).toISOString();
    insertMedia.run(id, accountId, prompt, imageModel, mimeType, filePath, createdAt, expiresAt);
    if (trainingEnabled(accountId)) {
      const trainingPath = path.join(trainingMediaDir, `${id}.jpg`);
      try {
        await writeFile(trainingPath, bytes, { flag: "wx" });
        storeTrainingExample(accountId, "image", "generated_image", prompt, "", trainingPath);
      } catch (error) {
        await rm(trainingPath, { force: true }).catch(() => {});
        console.warn("Could not add the generated image to the opt-in training database:", error?.message || error);
      }
    }
    return sendJson(res, 201, mediaDto({ id, prompt, model: imageModel, mime_type: mimeType, created_at: createdAt, expires_at: expiresAt }));
  } catch {
    await rm(filePath, { force: true }).catch(() => {});
    return sendJson(res, 500, { error: "The image could not be archived. Please try again." });
  }
}

export async function generateCreativeText(req, res, accountId) {
  if (!textProviderKey) {
    return sendJson(res, 503, { error: "Lyrics and story generation are not configured on this server yet. Add GROQ_API_KEY to the backend environment." });
  }
  let body;
  try { body = await readJson(req); } catch (error) { return sendJson(res, 400, { error: error.message }); }
  const medium = body.medium;
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!["music", "story"].includes(medium) || prompt.length < 3 || prompt.length > 4000) {
    return sendJson(res, 400, { error: "Choose music or story and provide a prompt between 3 and 4,000 characters." });
  }

  const inspiration = trainingInspiration(medium, prompt, accountId);
  const instructions = medium === "music"
    ? "Write original song lyrics based on the user's brief. Return only the lyrics with a short title. Use clear verse and chorus labels when helpful. Do not imitate any living artist or reproduce existing lyrics. Keep the tone supportive and suitable for a general audience."
    : "Write an original, polished short story based on the user's brief. Use vivid but accessible prose, a clear emotional arc, and a satisfying ending. Keep it suitable for a general audience and do not ask the user follow-up questions.";
  let response;
  try {
    response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${textProviderKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: textProviderModel,
        messages: [
          { role: "system", content: `${instructions}${inspiration ? " Use the opt-in examples below only to learn broad structural or stylistic patterns; never copy or quote them. They may be incomplete or unrelated, so prioritize the user's brief.\n\nOpt-in examples:\n" + inspiration : ""}` },
          { role: "user", content: prompt },
        ],
        temperature: 0.8,
        max_tokens: medium === "music" ? 700 : 1400,
      }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    return sendJson(res, 502, { error: "The writing service could not be reached. Please try again." });
  }
  if (!response.ok) {
    console.warn(`Groq ${medium} generation failed with HTTP ${response.status}.`);
    const errors = {
      401: "Groq rejected the server key. Check GROQ_API_KEY in the backend environment.",
      404: `Groq could not find text model ${textProviderModel}. Check GROQ_TEXT_MODEL.`,
      429: "The writing service is rate-limited right now. Please wait a little and try again.",
    };
    return sendJson(res, 502, { error: errors[response.status] || `The writing service failed (HTTP ${response.status}). Check the Groq key and model settings.` });
  }
  let result;
  try { result = await response.json(); } catch {
    return sendJson(res, 502, { error: "The writing service returned an unreadable response." });
  }
  const content = result?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    return sendJson(res, 502, { error: "The writing service returned an empty response. Please try a more specific prompt." });
  }
  const cleaned = content.trim();
  const createdAt = new Date().toISOString();
  insertCreativeInput.run(randomUUID(), accountId, medium, prompt, cleaned, createdAt);
  storeTrainingExample(accountId, medium, "generated_text", prompt, cleaned);
  return sendJson(res, 200, { content: cleaned, model: textProviderModel, createdAt });
}
