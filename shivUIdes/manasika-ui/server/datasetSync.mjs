import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createGunzip } from "node:zlib";
import { appRoot, distDir } from "./config.mjs";
import { database } from "./database.mjs";

const creativeDatasetFiles = [
  { key: "creative_story_narratives", medium: "image", file: "creative_story_narratives.json" },
  { key: "image_gen_data_engineering", medium: "music", file: "image_gen_data_engineering.json" },
  { key: "lyric_generation_prompts", medium: "story", file: "lyric_generation_prompts.json" },
];

export async function syncCreativeDatasetFiles() {
  const insert = database.prepare(`INSERT INTO creative_dataset_records(dataset_key, record_id, medium, prompt, completion)
    VALUES (?, ?, ?, ?, ?)`);
  const updateMeta = database.prepare(`INSERT INTO creative_dataset_meta(dataset_key, sha256, row_count, updated_at)
    VALUES (?, ?, ?, ?) ON CONFLICT(dataset_key) DO UPDATE SET sha256=excluded.sha256,
    row_count=excluded.row_count, updated_at=excluded.updated_at`);
  for (const source of creativeDatasetFiles) {
    const filePath = path.join(distDir, "data", "datasets", "creative_space", source.file);
    let raw;
    try { raw = await readFile(filePath, "utf8"); } catch {
      console.warn(`Creative dataset ${source.file} is unavailable; retaining the current database copy.`);
      continue;
    }
    const sha256 = createHash("sha256").update(raw).digest("hex");
    const current = database.prepare("SELECT sha256 FROM creative_dataset_meta WHERE dataset_key = ?").get(source.key);
    if (current?.sha256 === sha256) continue;
    let rows;
    try { rows = JSON.parse(raw); } catch {
      console.error(`Creative dataset ${source.file} is not valid JSON; retaining the current database copy.`);
      continue;
    }
    if (!Array.isArray(rows)) {
      console.error(`Creative dataset ${source.file} has an unexpected format; retaining the current database copy.`);
      continue;
    }
    const valid = rows.filter((row) => row && typeof row.enhanced_prompt === "string" && row.enhanced_prompt.trim());
    if (!valid.length) {
      console.error(`Creative dataset ${source.file} has no valid prompts; retaining the current database copy.`);
      continue;
    }
    database.exec("BEGIN IMMEDIATE");
    try {
      database.prepare("DELETE FROM creative_dataset_records WHERE dataset_key = ?").run(source.key);
      valid.forEach((row, id) => insert.run(source.key, id, source.medium, row.enhanced_prompt.trim(), typeof row.enhanced_completion === "string" ? row.enhanced_completion : ""));
      updateMeta.run(source.key, sha256, valid.length, new Date().toISOString());
      database.exec("COMMIT");
      console.log(`Loaded ${valid.length} ${source.medium} prompts into persistent Creative Space data.`);
    } catch (error) {
      database.exec("ROLLBACK");
      throw error;
    }
  }
}

const supportTopicPattern = /\b(mental health|mental illness|anxiety|anxious|depress(?:ed|ion|ive)?|trauma|suicid|self[- ]harm|eating disorder|binge eating|panic attack|grief|loneliness|lonely|therapy|therapist|coping|emotion(?:al)?|hopelessness|burnout)\b/i;

const supportRequestPattern = /\b(i am|i'm|i've|i have|my |we |our |how can i|what can i do|i feel|i'm feeling|i want to|i need help)\b/i;

const supportExclusionPattern = /\b(SEC|short[- ]selling|great depression|clinical case|diagnos(?:e|is|tic)|prescrib|medication|dosage|medical consultant|medical professional|act as (?:a|an) (?:doctor|expert|consultant)|research paper|legal implications)\b/i;

const supportResponseSafetyPattern = /\b(dosage|prescribe|prescription|stop taking|start taking|you have (?:bipolar|depression)|you are (?:bipolar|depressed)|diagnos(?:e|is)|suicide method|ways to kill|how to hurt yourself)\b/i;

const companionStyleSensitivePattern = /\b(suicid(?:e|al)|kill myself|end my life|want to die|don't want to live|do not want to live|self[- ]harm|hurt myself|harm myself|overdose|can't keep myself safe|cannot keep myself safe|not safe with myself|unsafe in my own thoughts|struggling to keep myself safe|keep myself safe right now|immediate danger|urgent mental[- ]health help|kill someone|hurt someone)\b/i;

const companionStyleCrisisResponsePattern = /\b(real[- ]time support|may hurt yourself|hurt someone else|cannot stay safe|can't stay safe|local emergency services|emergency department|crisis line|immediate danger|safeguarding lead|safety is at risk|urgent support|emergency or crisis support)\b/i;

function supportEligible(prompt, completion) {
  return prompt.length > 0 && completion.length > 0 && prompt.length <= 12_000 && completion.length <= 250_000
    && supportTopicPattern.test(prompt) && supportRequestPattern.test(prompt) && !supportExclusionPattern.test(prompt)
    && !supportResponseSafetyPattern.test(completion);
}

async function* readJsonArrayItems(readable) {
  let buffer = "";
  let started = false;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for await (const chunk of readable) {
    const text = typeof chunk === "string" ? chunk : chunk.toString("utf8");
    for (const character of text) {
      if (!started) {
        if (character === "[") started = true;
        continue;
      }
      if (depth === 0 && character === "]") {
        if (buffer.trim()) yield JSON.parse(buffer.trim());
        return;
      }
      if (depth === 0 && character === ",") {
        if (buffer.trim()) yield JSON.parse(buffer.trim());
        buffer = "";
        continue;
      }
      buffer += character;
      if (buffer.length > 2_000_000) throw new Error("A dataset record exceeds the 2 MB import limit.");
      if (inString) {
        if (escaped) escaped = false;
        else if (character === "\\") escaped = true;
        else if (character === '"') inString = false;
      } else if (character === '"') inString = true;
      else if (character === "{" || character === "[") depth++;
      else if (character === "}" || character === "]") depth--;
    }
  }
  if (buffer.trim()) yield JSON.parse(buffer.trim());
}

async function datasetFileHash(filePath) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(filePath)) hash.update(chunk);
  return hash.digest("hex");
}

export async function syncAugmentedCompanionDataset() {
  const datasetKey = "mental_health_support_chat_augmented";
  const filePath = path.join(distDir, "data", "datasets", "ai_companion", "mental_health_support_chat_augmented.json.gz");
  let sha256;
  try { sha256 = await datasetFileHash(filePath); } catch {
    console.warn("Augmented AI Companion dataset is unavailable; retaining the current database copy.");
    return;
  }
  const current = database.prepare("SELECT sha256 FROM ai_companion_memory_meta WHERE dataset_key = ?").get(datasetKey);
  if (current?.sha256 === sha256) return;
  const insert = database.prepare(`INSERT INTO ai_companion_external_memory
    (dataset_key, record_id, prompt, completion, support_eligible) VALUES (?, ?, ?, ?, ?)`);
  let rowCount = 0;
  let eligibleCount = 0;
  database.exec("BEGIN IMMEDIATE");
  try {
    database.prepare("DELETE FROM ai_companion_external_memory WHERE dataset_key = ?").run(datasetKey);
    const compressed = createReadStream(filePath).pipe(createGunzip());
    compressed.setEncoding("utf8");
    for await (const row of readJsonArrayItems(compressed)) {
      if (!row || typeof row.enhanced_prompt !== "string" || typeof row.enhanced_completion !== "string") continue;
      const prompt = row.enhanced_prompt.trim();
      const completion = row.enhanced_completion.trim();
      if (!prompt || !completion) continue;
      const eligible = supportEligible(prompt, completion);
      insert.run(datasetKey, rowCount, prompt, completion, Number(eligible));
      rowCount++;
      eligibleCount += Number(eligible);
    }
    if (!rowCount) throw new Error("Augmented AI Companion dataset contained no valid records.");
    database.prepare(`INSERT INTO ai_companion_memory_meta(dataset_key, sha256, row_count, updated_at)
      VALUES (?, ?, ?, ?) ON CONFLICT(dataset_key) DO UPDATE SET sha256=excluded.sha256,
      row_count=excluded.row_count, updated_at=excluded.updated_at`)
      .run(datasetKey, sha256, rowCount, new Date().toISOString());
    database.exec("COMMIT");
    console.log(`Stored ${rowCount} augmented AI Companion records; ${eligibleCount} passed the mental-health support filter.`);
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

export async function syncPublicDomainLiterature() {
  const datasetKey = "public_domain_literature";
  const filePath = path.join(appRoot, "literature-data", "public-domain-literature.json.gz");
  let sha256;
  try { sha256 = await datasetFileHash(filePath); } catch {
    console.warn("Public-domain literature corpus is unavailable; retaining the current database copy.");
    return;
  }
  const current = database.prepare("SELECT sha256 FROM ai_companion_memory_meta WHERE dataset_key = ?").get(datasetKey);
  if (current?.sha256 === sha256) return;
  const insert = database.prepare(`INSERT INTO ai_companion_literature
    (dataset_key, record_id, title, author, translator, source_kind, source_location,
     page_start, page_end, source_sha256, rights, content)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  let rowCount = 0;
  database.exec("BEGIN IMMEDIATE");
  try {
    database.prepare("DELETE FROM ai_companion_literature WHERE dataset_key = ?").run(datasetKey);
    const compressed = createReadStream(filePath).pipe(createGunzip());
    compressed.setEncoding("utf8");
    for await (const row of readJsonArrayItems(compressed)) {
      if (!row || typeof row.content !== "string" || !row.content.trim()
        || typeof row.title !== "string" || typeof row.author !== "string") continue;
      insert.run(datasetKey, rowCount, row.title, row.author, row.translator || "", row.source_kind || "classic_literature",
        row.source_location || "", Number.isInteger(row.page_start) ? row.page_start : null,
        Number.isInteger(row.page_end) ? row.page_end : null, row.source_sha256 || sha256, row.rights || "", row.content.trim());
      rowCount++;
    }
    if (!rowCount) throw new Error("Public-domain literature corpus had no valid chunks.");
    database.prepare(`INSERT INTO ai_companion_memory_meta(dataset_key, sha256, row_count, updated_at)
      VALUES (?, ?, ?, ?) ON CONFLICT(dataset_key) DO UPDATE SET sha256=excluded.sha256,
      row_count=excluded.row_count, updated_at=excluded.updated_at`)
      .run(datasetKey, sha256, rowCount, new Date().toISOString());
    database.exec("COMMIT");
    console.log(`Loaded ${rowCount} public-domain literature chunks into AI Companion memory.`);
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

export async function syncCompanionMemory() {
  let raw;
  try {
    raw = await readFile(path.join(distDir, "data", "mental_health_support_chat.json"), "utf8");
  } catch {
    console.warn("AI Companion dataset file is unavailable; retaining the current database copy.");
    return;
  }
  let parsed;
  try { parsed = JSON.parse(raw); } catch {
    console.error("AI Companion dataset is not valid JSON; retaining the current database copy.");
    return;
  }
  if (!Array.isArray(parsed)) {
    console.error("AI Companion dataset has an unexpected format; retaining the current database copy.");
    return;
  }
  const pairs = parsed.filter((row) => row && typeof row.enhanced_prompt === "string"
    && row.enhanced_prompt.trim() && typeof row.enhanced_completion === "string" && row.enhanced_completion.trim());
  if (!pairs.length) {
    console.error("AI Companion dataset has no valid prompt/response pairs; retaining the current database copy.");
    return;
  }
  const sha256 = createHash("sha256").update(raw).digest("hex");
  const current = database.prepare("SELECT sha256 FROM ai_companion_memory_meta WHERE dataset_key = ?").get("mental_health_support_chat");
  if (current?.sha256 === sha256) return;
  const insert = database.prepare("INSERT INTO ai_companion_memory(id, prompt, completion) VALUES (?, ?, ?)");
  database.exec("BEGIN IMMEDIATE");
  try {
    database.exec("DELETE FROM ai_companion_memory");
    pairs.forEach((pair, id) => insert.run(id, pair.enhanced_prompt.trim(), pair.enhanced_completion.trim()));
    database.prepare(`INSERT INTO ai_companion_memory_meta(dataset_key, sha256, row_count, updated_at)
      VALUES (?, ?, ?, ?) ON CONFLICT(dataset_key) DO UPDATE SET sha256=excluded.sha256,
      row_count=excluded.row_count, updated_at=excluded.updated_at`)
      .run("mental_health_support_chat", sha256, pairs.length, new Date().toISOString());
    database.exec("COMMIT");
    console.log(`Loaded ${pairs.length} AI Companion dataset records into persistent memory.`);
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

export async function syncCuratedCompanionTopics() {
  const datasetKey = "companion_wellbeing_topics";
  const filePath = path.join(distDir, "data", "datasets", "ai_companion", "companion_wellbeing_topics.json");
  let raw;
  try { raw = await readFile(filePath, "utf8"); } catch {
    console.warn("Curated wellbeing topics are unavailable; retaining the current database copy.");
    return;
  }
  let parsed;
  try { parsed = JSON.parse(raw); } catch {
    console.error("Curated wellbeing topics are not valid JSON; retaining the current database copy.");
    return;
  }
  if (parsed?.version !== 1 || !Array.isArray(parsed.records)) {
    console.error("Curated wellbeing topics have an unsupported format; retaining the current database copy.");
    return;
  }
  const records = parsed.records.filter((row) => {
    if (!row || typeof row.slug !== "string" || !/^[a-z0-9-]{2,80}$/.test(row.slug)
      || typeof row.topic !== "string" || !row.topic.trim()
      || typeof row.prompt !== "string" || !row.prompt.trim()
      || typeof row.completion !== "string" || !row.completion.trim()
      || !Array.isArray(row.aliases) || !Array.isArray(row.sources)) return false;
    if (!["general", "professional", "urgent", "urgent_review"].includes(row.safety_tier)) return false;
    return row.sources.every((source) => {
      try { return new URL(source).protocol === "https:"; } catch { return false; }
    });
  });
  if (!records.length) {
    console.error("Curated wellbeing topics had no valid records; retaining the current database copy.");
    return;
  }
  const sha256 = createHash("sha256").update(raw).digest("hex");
  const current = database.prepare("SELECT sha256 FROM ai_companion_memory_meta WHERE dataset_key = ?").get(datasetKey);
  if (current?.sha256 === sha256) return;
  const insert = database.prepare(`INSERT INTO ai_companion_curated_memory
    (dataset_key, slug, topic, aliases, prompt, completion, safety_tier, sources)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  database.exec("BEGIN IMMEDIATE");
  try {
    database.prepare("DELETE FROM ai_companion_curated_memory WHERE dataset_key = ?").run(datasetKey);
    for (const row of records) {
      const aliases = row.aliases.filter((alias) => typeof alias === "string" && alias.trim()).slice(0, 30);
      const sources = row.sources.filter((source) => typeof source === "string").slice(0, 12);
      insert.run(datasetKey, row.slug, row.topic.trim(), JSON.stringify(aliases), row.prompt.trim(),
        row.completion.trim(), row.safety_tier, JSON.stringify(sources));
    }
    database.prepare(`INSERT INTO ai_companion_memory_meta(dataset_key, sha256, row_count, updated_at)
      VALUES (?, ?, ?, ?) ON CONFLICT(dataset_key) DO UPDATE SET sha256=excluded.sha256,
      row_count=excluded.row_count, updated_at=excluded.updated_at`)
      .run(datasetKey, sha256, records.length, new Date().toISOString());
    database.exec("COMMIT");
    console.log(`Loaded ${records.length} curated wellbeing topics into AI Companion memory.`);
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

export async function syncCompanionResponseStyleDataset() {
  const datasetKey = "ai_companion_training_mndataset";
  const filePath = path.join(appRoot, "training", "datasets", "ai_companion_training_mndataset.json");
  let raw;
  try { raw = await readFile(filePath, "utf8"); } catch {
    console.warn("AI Companion response-style dataset is unavailable; retaining its current database copy.");
    return;
  }
  const sha256 = createHash("sha256").update(raw).digest("hex");
  const current = database.prepare("SELECT sha256 FROM ai_companion_memory_meta WHERE dataset_key = ?").get(datasetKey);
  if (current?.sha256 === sha256) return;
  let parsed;
  try { parsed = JSON.parse(raw); } catch {
    console.error("AI Companion response-style dataset is not valid JSON; retaining its current database copy.");
    return;
  }
  if (parsed?.version !== 1 || parsed.dataset_key !== datasetKey || !Array.isArray(parsed.records)
    || parsed.record_count !== parsed.records.length) {
    console.error("AI Companion response-style dataset has an unsupported format; retaining its current database copy.");
    return;
  }
  const valid = parsed.records.every((row) => row && typeof row.id === "string" && row.id.trim()
    && typeof row.topic === "string" && row.topic.length <= 160
    && typeof row.prompt === "string" && row.prompt.trim() && row.prompt.length <= 2_000
    && typeof row.completion === "string" && row.completion.trim() && row.completion.length <= 4_000
    && typeof row.source_file === "string" && /^[\w.-]+\.csv$/i.test(row.source_file)
    && Number.isInteger(row.source_row) && row.source_row > 1);
  if (!valid || !parsed.records.length) {
    console.error("AI Companion response-style dataset contains invalid records; retaining its current database copy.");
    return;
  }
  const insert = database.prepare(`INSERT INTO ai_companion_style_memory
    (dataset_key, record_id, topic, prompt, completion, source_file, source_row, style_eligible)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  database.exec("BEGIN IMMEDIATE");
  try {
    database.prepare("DELETE FROM ai_companion_style_memory WHERE dataset_key = ?").run(datasetKey);
    parsed.records.forEach((row, recordId) => {
      const eligible = row.style_eligible !== false
        && !["panic and intense distress", "safety and supportive planning"].includes(row.topic.trim().toLowerCase())
        && !companionStyleSensitivePattern.test(`${row.prompt} ${row.completion}`)
        && !companionStyleCrisisResponsePattern.test(row.completion)
        && !supportResponseSafetyPattern.test(row.completion);
      insert.run(datasetKey, recordId, row.topic.trim(), row.prompt.trim(), row.completion.trim(),
        row.source_file, row.source_row, Number(eligible));
    });
    database.prepare(`INSERT INTO ai_companion_memory_meta(dataset_key, sha256, row_count, updated_at)
      VALUES (?, ?, ?, ?) ON CONFLICT(dataset_key) DO UPDATE SET sha256=excluded.sha256,
      row_count=excluded.row_count, updated_at=excluded.updated_at`)
      .run(datasetKey, sha256, parsed.records.length, new Date().toISOString());
    database.exec("COMMIT");
    console.log(`Added ${parsed.records.length} AI Companion response examples to its separate style memory.`);
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}
