import { mkdir } from "node:fs/promises";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { creativeUploadsDir, dbPath, mediaDir, trainingDbPath, trainingMediaDir } from "./config.mjs";

await mkdir(mediaDir, { recursive: true });

await mkdir(creativeUploadsDir, { recursive: true });

await mkdir(trainingMediaDir, { recursive: true });

await mkdir(path.dirname(trainingDbPath), { recursive: true });

export const database = new DatabaseSync(dbPath);

database.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS creative_accounts (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS creative_media (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES creative_accounts(id) ON DELETE CASCADE,
    prompt TEXT NOT NULL,
    model TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    file_path TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS creative_media_account_created
    ON creative_media(account_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS creative_media_expiry ON creative_media(expires_at);
  CREATE TABLE IF NOT EXISTS creative_user_inputs (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES creative_accounts(id) ON DELETE CASCADE,
    medium TEXT NOT NULL CHECK (medium IN ('image', 'music', 'story')),
    prompt TEXT NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS creative_inputs_account_created ON creative_user_inputs(account_id, created_at DESC);
  CREATE TABLE IF NOT EXISTS creative_uploads (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES creative_accounts(id) ON DELETE CASCADE,
    medium TEXT NOT NULL CHECK (medium IN ('image', 'music', 'story')),
    display_name TEXT NOT NULL,
    original_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    file_path TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS creative_uploads_account_medium_created
    ON creative_uploads(account_id, medium, created_at DESC);
  CREATE TABLE IF NOT EXISTS ai_companion_memory (
    id INTEGER PRIMARY KEY,
    prompt TEXT NOT NULL,
    completion TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS ai_companion_memory_meta (
    dataset_key TEXT PRIMARY KEY,
    sha256 TEXT NOT NULL,
    row_count INTEGER NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS ai_companion_external_memory (
    dataset_key TEXT NOT NULL,
    record_id INTEGER NOT NULL,
    prompt TEXT NOT NULL,
    completion TEXT NOT NULL,
    support_eligible INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY(dataset_key, record_id)
  );
  CREATE INDEX IF NOT EXISTS ai_companion_external_support ON ai_companion_external_memory(dataset_key, support_eligible);
  CREATE TABLE IF NOT EXISTS ai_companion_style_memory (
    dataset_key TEXT NOT NULL,
    record_id INTEGER NOT NULL,
    topic TEXT NOT NULL DEFAULT '',
    prompt TEXT NOT NULL,
    completion TEXT NOT NULL,
    source_file TEXT NOT NULL,
    source_row INTEGER NOT NULL,
    style_eligible INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY(dataset_key, record_id)
  );
  CREATE INDEX IF NOT EXISTS ai_companion_style_eligible
    ON ai_companion_style_memory(dataset_key, style_eligible);
  CREATE TABLE IF NOT EXISTS ai_companion_curated_memory (
    dataset_key TEXT NOT NULL,
    slug TEXT NOT NULL,
    topic TEXT NOT NULL,
    aliases TEXT NOT NULL,
    prompt TEXT NOT NULL,
    completion TEXT NOT NULL,
    safety_tier TEXT NOT NULL,
    sources TEXT NOT NULL,
    PRIMARY KEY(dataset_key, slug)
  );
  CREATE INDEX IF NOT EXISTS ai_companion_curated_topic ON ai_companion_curated_memory(dataset_key, topic);
  CREATE TABLE IF NOT EXISTS ai_companion_literature (
    dataset_key TEXT NOT NULL,
    record_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    translator TEXT NOT NULL DEFAULT '',
    source_kind TEXT NOT NULL,
    source_location TEXT NOT NULL,
    page_start INTEGER,
    page_end INTEGER,
    source_sha256 TEXT NOT NULL,
    rights TEXT NOT NULL,
    content TEXT NOT NULL,
    PRIMARY KEY(dataset_key, record_id)
  );
  CREATE INDEX IF NOT EXISTS ai_companion_literature_kind ON ai_companion_literature(source_kind, dataset_key);
  CREATE TABLE IF NOT EXISTS creative_dataset_records (
    dataset_key TEXT NOT NULL,
    record_id INTEGER NOT NULL,
    medium TEXT NOT NULL CHECK (medium IN ('image', 'music', 'story')),
    prompt TEXT NOT NULL,
    completion TEXT NOT NULL DEFAULT '',
    PRIMARY KEY(dataset_key, record_id)
  );
  CREATE INDEX IF NOT EXISTS creative_dataset_medium ON creative_dataset_records(medium, dataset_key);
  CREATE TABLE IF NOT EXISTS creative_dataset_meta (
    dataset_key TEXT PRIMARY KEY,
    sha256 TEXT NOT NULL,
    row_count INTEGER NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

export const trainingDatabase = new DatabaseSync(trainingDbPath);

trainingDatabase.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS creative_training_consent (
    account_id TEXT PRIMARY KEY,
    enabled INTEGER NOT NULL CHECK (enabled IN (0, 1)),
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS creative_training_examples (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    medium TEXT NOT NULL CHECK (medium IN ('image', 'music', 'story')),
    source TEXT NOT NULL CHECK (source IN ('saved_input', 'generated_text', 'generated_image', 'uploaded_artwork')),
    prompt TEXT NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    asset_path TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS creative_training_medium_created
    ON creative_training_examples(medium, created_at DESC);
  CREATE INDEX IF NOT EXISTS creative_training_account
    ON creative_training_examples(account_id, created_at DESC);
`);

export const getTrainingConsent = trainingDatabase.prepare("SELECT enabled FROM creative_training_consent WHERE account_id = ?");

export const insertTrainingConsent = trainingDatabase.prepare(`INSERT INTO creative_training_consent(account_id, enabled, updated_at)
  VALUES (?, ?, ?) ON CONFLICT(account_id) DO UPDATE SET enabled=excluded.enabled, updated_at=excluded.updated_at`);

export const insertTrainingExample = trainingDatabase.prepare(`INSERT INTO creative_training_examples
  (id, account_id, medium, source, prompt, content, asset_path, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);

export const listTrainingExamples = trainingDatabase.prepare(`SELECT example.prompt, example.content FROM creative_training_examples AS example
  INNER JOIN creative_training_consent AS consent ON consent.account_id = example.account_id AND consent.enabled = 1
  WHERE example.medium = ? AND example.account_id != ? ORDER BY example.created_at DESC LIMIT 500`);

export const deleteTrainingExamples = trainingDatabase.prepare("DELETE FROM creative_training_examples WHERE account_id = ?");
