import {
  crisisReply, isCrisisMessage, isMedicalRequest, isUsableSupportReply, literatureIntentPattern,
  medicalReply, noMatchReply, personalSupportIntentPattern, psychologyLearningIntentPattern,
} from "../../shared/companionSafety.js";
import { ApiError, type CompanionTurn, getCompanionMemoryReply } from "./creativeMediaApi";

type SupportPair = { enhanced_prompt: string; enhanced_completion: string };
type StoredSupportPair = SupportPair & { id: number };

const DB_NAME = "manasika-ai-companion-memory";
const DB_VERSION = 1;
const DATASET_VERSION = "mental-health-support-chat-2026-11-15-v1";
const DATASET_URL = `${import.meta.env.BASE_URL}data/mental_health_support_chat.json`;
const STOP_WORDS = new Set("about after again against all also am an and any are as at be because been before being between both but by can could did do does doing down during each few feel feels feeling felt for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my myself need no nor not of off on once only or other our ours ourselves out over own please really same she should so some such than that the their theirs them themselves then there these they this those think through to too under until up very was we were want what when where which while who whom why with would you your yours yourself yourselves help".split(" "));

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) return reject(new Error("IndexedDB is unavailable."));
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("responses")) db.createObjectStore("responses", { keyPath: "id" });
      if (!db.objectStoreNames.contains("metadata")) db.createObjectStore("metadata", { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open AI Companion storage."));
  });
}

async function fetchPairs(): Promise<SupportPair[]> {
  const response = await fetch(DATASET_URL);
  if (!response.ok) throw new Error(`Support dataset request failed (${response.status}).`);
  const data: unknown = await response.json();
  if (!Array.isArray(data)) throw new Error("Support dataset format is invalid.");
  return data.filter((row): row is SupportPair =>
    !!row && typeof row.enhanced_prompt === "string" && row.enhanced_prompt.trim().length > 0
      && typeof row.enhanced_completion === "string" && row.enhanced_completion.trim().length > 0,
  );
}

async function loadPairsFromDatabase(): Promise<SupportPair[]> {
  const db = await openDatabase();
  try {
    const version = await new Promise<string | undefined>((resolve, reject) => {
      const request = db.transaction("metadata", "readonly").objectStore("metadata").get("dataset-version");
      request.onsuccess = () => resolve(request.result?.value);
      request.onerror = () => reject(request.error);
    });
    if (version === DATASET_VERSION) {
      return await new Promise<SupportPair[]>((resolve, reject) => {
        const request = db.transaction("responses", "readonly").objectStore("responses").getAll();
        request.onsuccess = () => resolve(request.result.map(({ enhanced_prompt, enhanced_completion }) => ({ enhanced_prompt, enhanced_completion })));
        request.onerror = () => reject(request.error);
      });
    }

    const pairs = await fetchPairs();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(["responses", "metadata"], "readwrite");
      const responses = transaction.objectStore("responses");
      responses.clear();
      pairs.forEach((pair, id) => responses.put({ id, ...pair } satisfies StoredSupportPair));
      transaction.objectStore("metadata").put({ key: "dataset-version", value: DATASET_VERSION });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error("Could not save support responses."));
    });
    return pairs;
  } finally {
    db.close();
  }
}

let pairsPromise: Promise<SupportPair[]> | null = null;

function loadPairs(): Promise<SupportPair[]> {
  if (!pairsPromise) {
    pairsPromise = loadPairsFromDatabase().catch(() => fetchPairs()).catch(() => []);
  }
  return pairsPromise;
}

const TERM_ALIASES: Record<string, string> = {
  stressed: "stress", stressful: "stress", stressing: "stress",
  anxious: "anxiety", worry: "anxiety", worried: "anxiety", worrying: "anxiety",
  depressed: "lowmood", depression: "lowmood", sad: "lowmood", sadness: "lowmood",
  loneliness: "lonely", overwhelmed: "overwhelm", overwhelming: "overwhelm",
  exams: "exam", tests: "exam", studies: "study", studying: "study",
  friends: "relationship", friendship: "relationship", relationships: "relationship",
  sleeping: "sleep", burned: "burnout", burnt: "burnout",
};

const TOPIC_GROUPS = [
  /\b(stress|burnout|overwhelm|pressure|workload)\b/i,
  /\b(anxiety|panic|worry|fear|nervous)\b/i,
  /\b(lowmood|lonely|grief|hopeless|isolat)\b/i,
  /\b(exam|study|college|school|academic|student|assignment)\b/i,
  /\b(relationship|partner|friend|family|conflict)\b/i,
  /\b(sleep|insomnia|tired|fatigue)\b/i,
  /\b(anger|angry|irritat)\b/i,
];

function tokens(value: string): string[] {
  return (value.toLowerCase().match(/[a-z]{3,}/g) ?? [])
    .filter((word) => !STOP_WORDS.has(word))
    .map((word) => TERM_ALIASES[word] ?? word);
}

function topics(value: string): number[] {
  const normalized = tokens(value).join(" ");
  return TOPIC_GROUPS.reduce<number[]>((matches, pattern, index) => pattern.test(normalized) ? [...matches, index] : matches, []);
}

function retrieveResponse(query: string, pairs: SupportPair[]): SupportPair | null {
  const queryTerms = [...new Set(tokens(query))];
  if (!queryTerms.length) return null;
  const documents = pairs.map((pair) => ({ pair, terms: tokens(pair.enhanced_prompt) }));
  const documentFrequency = new Map(queryTerms.map((term) => [term, documents.reduce((count, document) => count + (new Set(document.terms).has(term) ? 1 : 0), 0)]));
  const weights = new Map(queryTerms.map((term) => [term, Math.log(1 + (documents.length + 0.5) / ((documentFrequency.get(term) ?? 0) + 0.5))]));
  const queryWeight = queryTerms.reduce((total, term) => total + (weights.get(term) ?? 0), 0) || 1;
  const queryTopics = topics(query);
  const candidates: { pair: SupportPair; score: number }[] = [];
  for (const document of documents) {
    const documentTerms = new Set(document.terms);
    const matched = queryTerms.filter((term) => documentTerms.has(term));
    const coverage = matched.reduce((total, term) => total + (weights.get(term) ?? 0), 0) / queryWeight;
    const topicMatch = topics(document.pair.enhanced_prompt).some((candidateTopic) => queryTopics.includes(candidateTopic));
    const phraseMatch = queryTerms.some((term, index) => index < queryTerms.length - 1
      && document.pair.enhanced_prompt.toLowerCase().includes(`${term} ${queryTerms[index + 1]}`));
    const score = coverage * 0.78 + Number(topicMatch) * 0.14 + Number(phraseMatch) * 0.08;
    if (queryTerms.length >= 2 && matched.length < 2 && !topicMatch) continue;
    if (score >= 0.34) candidates.push({ pair: document.pair, score });
  }
  // The dataset contains off-topic and unsafe completions; return the best one that passes the checks.
  return candidates.sort((left, right) => right.score - left.score)
    .find(({ pair }) => isUsableSupportReply(pair.enhanced_completion) && isUsableSupportReply(conciseSupportText(pair.enhanced_completion)))?.pair ?? null;
}

function conciseSupportText(completion: string): string {
  const firstParagraph = completion.split(/\n\s*\n/)[0].replace(/\s+/g, " ").replace(/[*_`#]/g, "").trim();
  const sentences = firstParagraph.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [firstParagraph];
  const selected: string[] = [];
  let wordCount = 0;
  for (const sentence of sentences) {
    const cleanSentence = sentence.trim();
    if (!cleanSentence || cleanSentence.includes("?")) continue;
    const count = cleanSentence.split(/\s+/).length;
    if (wordCount + count > 100) break;
    selected.push(cleanSentence);
    wordCount += count;
  }
  return selected.join(" ");
}

export type CompanionReply = {
  text: string;
  /** ok: AI reply · safety: fixed crisis/medical reply · offline: browser fallback · rate-limited · no-match */
  kind: "ok" | "safety" | "offline" | "rate-limited" | "no-match";
};

const offlineLiteratureReply = "I can’t reach my literature memory right now, so I won’t guess. Please try again in a moment.";

/**
 * Gets a Companion reply. Crisis and medical messages are answered immediately (even offline).
 * If the API is unreachable, a reply from the browser's copy of the support dataset is used and
 * marked as offline; rate limits are reported as such rather than hidden.
 */
export async function getCompanionReply(message: string, history: CompanionTurn[] = []): Promise<CompanionReply> {
  if (isCrisisMessage(message)) return { text: crisisReply, kind: "safety" };
  if (isMedicalRequest(message)) return { text: medicalReply, kind: "safety" };
  try {
    const result = await getCompanionMemoryReply(message, history);
    if (!result.reply) return { text: noMatchReply, kind: "no-match" };
    return { text: result.reply, kind: result.safety === "crisis" || result.safety === "medical" ? "safety" : "ok" };
  } catch (error) {
    if (error instanceof ApiError && error.status === 429) return { text: error.message, kind: "rate-limited" };
    // Offline or server error: fall back to the support dataset kept in this browser.
    const literatureQuestion = (literatureIntentPattern.test(message) || psychologyLearningIntentPattern.test(message)) && !personalSupportIntentPattern.test(message);
    if (literatureQuestion) return { text: offlineLiteratureReply, kind: "offline" };
    const pairs = await loadPairs();
    const match = retrieveResponse(message, pairs);
    return { text: (match && conciseSupportText(match.enhanced_completion)) || noMatchReply, kind: "offline" };
  }
}
