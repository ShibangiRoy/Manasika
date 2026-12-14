import { database, trainingDatabase } from "./database.mjs";
import { syncAugmentedCompanionDataset, syncCompanionMemory, syncCompanionResponseStyleDataset, syncCreativeDatasetFiles, syncCuratedCompanionTopics, syncPublicDomainLiterature } from "./datasetSync.mjs";

await syncCompanionMemory();

await syncCuratedCompanionTopics();

await syncCompanionResponseStyleDataset();

await syncCreativeDatasetFiles();

await syncAugmentedCompanionDataset();

await syncPublicDomainLiterature();

export const accountInsert = database.prepare("INSERT OR IGNORE INTO creative_accounts(id, created_at) VALUES (?, ?)");

export const getAccount = database.prepare("SELECT id FROM creative_accounts WHERE id = ?");

/** Moves a guest session's archive into a signed-in account (first sign-in on a device). */
const moveMedia = database.prepare("UPDATE creative_media SET account_id = ? WHERE account_id = ?");
const moveInputs = database.prepare("UPDATE creative_user_inputs SET account_id = ? WHERE account_id = ?");
const moveUploads = database.prepare("UPDATE creative_uploads SET account_id = ? WHERE account_id = ?");
export function mergeAccountArchive(fromAccountId, toAccountId) {
  database.exec("BEGIN");
  try {
    moveMedia.run(toAccountId, fromAccountId);
    moveInputs.run(toAccountId, fromAccountId);
    moveUploads.run(toAccountId, fromAccountId);
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

export const insertMedia = database.prepare(`INSERT INTO creative_media
  (id, account_id, prompt, model, mime_type, file_path, created_at, expires_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);

export const listMedia = database.prepare(`SELECT id, prompt, model, mime_type, created_at, expires_at
  FROM creative_media WHERE account_id = ? ORDER BY created_at DESC LIMIT 50`);

export const getMedia = database.prepare(`SELECT id, account_id, prompt, model, mime_type, file_path, created_at
  FROM creative_media WHERE id = ? AND account_id = ?`);

export const countRecent = database.prepare(`SELECT COUNT(*) AS count FROM creative_media
  WHERE account_id = ? AND created_at >= ?`);

export const countGlobalRecent = database.prepare("SELECT COUNT(*) AS count FROM creative_media WHERE created_at >= ?");

export const deleteMedia = database.prepare("DELETE FROM creative_media WHERE id = ? AND account_id = ?");

export const insertCreativeUpload = database.prepare(`INSERT INTO creative_uploads
  (id, account_id, medium, display_name, original_name, mime_type, size_bytes, file_path, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

export const listCreativeUploads = database.prepare(`SELECT id, medium, display_name, original_name, mime_type, size_bytes, created_at, updated_at
  FROM creative_uploads WHERE account_id = ? AND medium = ? ORDER BY created_at DESC LIMIT 200`);

export const getCreativeUpload = database.prepare(`SELECT id, account_id, medium, display_name, original_name, mime_type, size_bytes, file_path, created_at, updated_at
  FROM creative_uploads WHERE id = ? AND account_id = ?`);

export const renameCreativeUpload = database.prepare(`UPDATE creative_uploads SET display_name = ?, updated_at = ? WHERE id = ? AND account_id = ?`);

export const deleteCreativeUpload = database.prepare("DELETE FROM creative_uploads WHERE id = ? AND account_id = ?");

export const insertCreativeInput = database.prepare(`INSERT INTO creative_user_inputs(id, account_id, medium, prompt, content, created_at)
  VALUES (?, ?, ?, ?, ?, ?)`);

export const listCompanionMemory = database.prepare("SELECT prompt, completion FROM ai_companion_memory");

export const listCuratedCompanionMemory = database.prepare(`SELECT topic, aliases, prompt, completion
  FROM ai_companion_curated_memory WHERE dataset_key = ?`);

export const listCompanionLiterature = database.prepare(`SELECT title, author, translator, source_kind, source_location,
  page_start, page_end, content, rights FROM ai_companion_literature`);

export const listCompanionStyleMemory = database.prepare(`SELECT record_id, topic, prompt, completion
  FROM ai_companion_style_memory WHERE dataset_key = ? AND style_eligible = 1`);

export const getAugmentedCompanionCompletion = database.prepare(`SELECT completion FROM ai_companion_external_memory
  WHERE dataset_key = ? AND record_id = ? AND support_eligible = 1`);

// Storage quotas and housekeeping
export const sumUploadBytesForAccount = database.prepare("SELECT COALESCE(SUM(size_bytes), 0) AS bytes FROM creative_uploads WHERE account_id = ?");
export const sumUploadBytesTotal = database.prepare("SELECT COALESCE(SUM(size_bytes), 0) AS bytes FROM creative_uploads");
export const countTrainingArtwork = trainingDatabase.prepare("SELECT COUNT(*) AS count FROM creative_training_examples WHERE account_id = ? AND asset_path IS NOT NULL");
/** Anonymous accounts that never saved anything (media, uploads and inputs cascade on delete). */
export const listEmptyAccounts = database.prepare(`SELECT id FROM creative_accounts WHERE created_at < ?
  AND NOT EXISTS (SELECT 1 FROM creative_media WHERE account_id = creative_accounts.id)
  AND NOT EXISTS (SELECT 1 FROM creative_uploads WHERE account_id = creative_accounts.id)
  AND NOT EXISTS (SELECT 1 FROM creative_user_inputs WHERE account_id = creative_accounts.id)
  LIMIT 5000`);
export const deleteAccount = database.prepare("DELETE FROM creative_accounts WHERE id = ?");
/** Accounts with a consent record keep their session so they can always withdraw shared examples. */
export const hasTrainingRecord = trainingDatabase.prepare(`SELECT 1 FROM creative_training_consent WHERE account_id = ?
  UNION SELECT 1 FROM creative_training_examples WHERE account_id = ? LIMIT 1`);

const accountFiles = database.prepare(`SELECT file_path FROM creative_media WHERE account_id = ?
  UNION ALL SELECT file_path FROM creative_uploads WHERE account_id = ?`);
const trainingAssets = trainingDatabase.prepare("SELECT asset_path FROM creative_training_examples WHERE account_id = ? AND asset_path IS NOT NULL");
const deleteTrainingRows = trainingDatabase.prepare("DELETE FROM creative_training_examples WHERE account_id = ?");
const deleteTrainingConsent = trainingDatabase.prepare("DELETE FROM creative_training_consent WHERE account_id = ?");

/** Removes an account and everything it stored. Returns the file paths to delete from disk. */
export function deleteAccountRecords(accountId) {
  const files = [
    ...accountFiles.all(accountId, accountId).map((row) => row.file_path),
    ...trainingAssets.all(accountId).map((row) => row.asset_path),
  ];
  deleteTrainingRows.run(accountId);
  deleteTrainingConsent.run(accountId);
  deleteAccount.run(accountId); // media, inputs and uploads cascade
  return files;
}
