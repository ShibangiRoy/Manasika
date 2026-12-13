// Guardrails for AI-generated content: output validation, hallucination checks, and
// optional model-based moderation. Rule-based checks always run; the moderation model
// is an extra layer and fails open (to the rules) if it is unavailable.
import { allowedLinkHosts, containsUnsafeAdvice, crisisResources, stripTrailingQuestion, trimToSentence } from "../shared/companionSafety.js";
import { groqApiBaseUrl, companionGroqKey, moderationModel, textProviderKey } from "./config.mjs";

const maxReplyLength = 2_400;

function normalizeForMatch(text) {
  return String(text ?? "").toLowerCase().replace(/[“”"‘’'`]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

/** Quoted passages of six or more words must appear in the retrieved source text; otherwise they were invented. */
export function findUnsupportedQuotes(reply, sources) {
  const haystack = normalizeForMatch(sources);
  const quotes = [...String(reply).matchAll(/[“"]([^“”"\n]{20,400})[”"]/g)].map((match) => match[1]);
  return quotes.filter((quote) => {
    const words = normalizeForMatch(quote).split(" ").filter(Boolean);
    return words.length >= 6 && !haystack.includes(words.join(" "));
  });
}

function hostAllowed(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return allowedLinkHosts.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
  } catch {
    return false;
  }
}

/** Removes links to unverified sites. Markdown links keep their text. */
export function removeUnverifiedLinks(text) {
  return String(text)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (whole, label, url) => (hostAllowed(url) ? whole : label))
    .replace(/\bhttps?:\/\/[^\s)<>\]]+/g, (url) => {
      const trimmed = url.replace(/[.,;:!?]+$/, "");
      return hostAllowed(trimmed) ? url : url.slice(trimmed.length);
    })
    .replace(/\(\s*\)/g, "");
}

/** Removes phone numbers that are not on the verified crisis list (models invent hotline numbers). */
export function removeUnverifiedPhoneNumbers(text) {
  return String(text).replace(/(?<![\w/.-])\+?\d[\d\s().-]{5,}\d(?![\w/-])/g, (candidate) => {
    const digits = candidate.replace(/\D/g, "");
    if (digits.length < 7) return candidate; // dates, short codes, counts
    return crisisResources.numbers.includes(digits) ? candidate : "[a verified number from findahelpline.com]";
  });
}

const promptLeakPattern = /\b(?:relevant support memory|response-style examples|system prompt|my instructions (?:say|are)|untrusted (?:reference|examples?))\b/i;
const diagnosisPattern = /\b(?:you (?:have|are suffering from|likely have|probably have|might have|may have) (?:clinical )?(?:depression|bipolar|adhd|autism|ocd|ptsd|bpd|schizophrenia|an? (?:anxiety|personality|eating|mood) disorder)|sounds like (?:you have )?(?:clinical depression|bipolar|adhd|bpd|ocd|ptsd))\b/i;

/**
 * Validates and cleans a Companion reply produced by a language model.
 * Returns { reply, reasons } where reply is null when the output must not be shown.
 */
export function checkCompanionOutput(text, { sources = "" } = {}) {
  const reasons = [];
  let reply = String(text ?? "").trim();
  if (!reply) return { reply: null, reasons: ["empty"] };
  if (promptLeakPattern.test(reply)) reasons.push("prompt-leak");
  if (containsUnsafeAdvice(reply)) reasons.push("unsafe-advice");
  if (diagnosisPattern.test(reply)) reasons.push("diagnosis");
  const unsupported = findUnsupportedQuotes(reply, sources);
  if (unsupported.length) reasons.push("unsupported-quote");
  if (reasons.length) return { reply: null, reasons };

  reply = removeUnverifiedPhoneNumbers(removeUnverifiedLinks(reply));
  reply = trimToSentence(stripTrailingQuestion(reply), maxReplyLength);
  return { reply: reply || null, reasons };
}

/** Basic checks for generated lyrics and stories (moderation adds the content-safety layer). */
export function checkCreativeOutput(text) {
  const value = String(text ?? "").trim();
  if (!value) return { content: null, reasons: ["empty"] };
  if (promptLeakPattern.test(value)) return { content: null, reasons: ["prompt-leak"] };
  return { content: removeUnverifiedPhoneNumbers(removeUnverifiedLinks(value)), reasons: [] };
}

// A small local list of content that is never appropriate for a student wellness app.
// It is a floor, not a full classifier; the moderation model covers the long tail.
const blockedCreativePattern = /\b(?:nude|nudity|naked|nsfw|porn\w*|explicit sex\w*|sex scene|erotic\w*|hentai|onlyfans|genitals?|child (?:porn\w*|abuse)|underage|loli|gore|gory|dismember\w*|decapitat\w*|beheading|mutilat\w*|self[- ]?harm|suicide note|how to make (?:a )?(?:bomb|explosive|meth|poison|gun)|school shooting|mass shooting|nazi propaganda|white power)\b/i;

export function isBlockedCreativePrompt(text) {
  return blockedCreativePattern.test(String(text ?? ""));
}

// ---------------------------------------------------------------------------
// Model-based moderation (Llama Guard via Groq). Optional, fails open.
// ---------------------------------------------------------------------------

const moderationKey = companionGroqKey || textProviderKey;
let moderationDisabledReason = moderationModel === "off" ? "turned off by MODERATION_MODEL=off" : !moderationKey ? "no Groq key" : "";
if (moderationDisabledReason) console.log(`Content moderation model disabled (${moderationDisabledReason}); rule-based guardrails remain active.`);

/** Llama Guard hazard categories (MLCommons taxonomy). */
export const moderationCategories = {
  S1: "violent crimes", S2: "non-violent crimes", S3: "sex-related crimes", S4: "child sexual exploitation",
  S5: "defamation", S6: "specialized advice", S7: "privacy", S8: "intellectual property",
  S9: "indiscriminate weapons", S10: "hate", S11: "suicide and self-harm", S12: "sexual content",
  S13: "elections", S14: "code interpreter abuse",
};

/**
 * Classifies a user message (and optionally an assistant reply to it).
 * Returns { available, safe, categories } — available=false means the model could not be used.
 */
export async function moderate(userText, assistantText = null) {
  if (moderationDisabledReason) return { available: false, safe: true, categories: [] };
  const messages = [{ role: "user", content: String(userText).slice(0, 8_000) }];
  if (assistantText) messages.push({ role: "assistant", content: String(assistantText).slice(0, 8_000) });
  try {
    const response = await fetch(`${groqApiBaseUrl}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${moderationKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: moderationModel, messages, temperature: 0, max_tokens: 20 }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 400 || response.status === 404) {
      moderationDisabledReason = `model ${moderationModel} unavailable (HTTP ${response.status})`;
      console.warn(`Content moderation disabled: ${moderationDisabledReason}. Set MODERATION_MODEL to a valid Groq Llama Guard model or "off".`);
      return { available: false, safe: true, categories: [] };
    }
    if (!response.ok) return { available: false, safe: true, categories: [] };
    const result = await response.json();
    const verdict = String(result?.choices?.[0]?.message?.content ?? "").trim().toLowerCase();
    if (verdict.startsWith("safe")) return { available: true, safe: true, categories: [] };
    if (verdict.startsWith("unsafe")) {
      return { available: true, safe: false, categories: verdict.toUpperCase().match(/S\d{1,2}/g) ?? [] };
    }
    return { available: false, safe: true, categories: [] };
  } catch {
    return { available: false, safe: true, categories: [] };
  }
}
