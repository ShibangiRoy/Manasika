// Periodic cleanup that used to run on every API request.
import { emptyAccountRetentionDays } from "./config.mjs";
import { removeExpiredMedia } from "./creative.mjs";
import { deleteAccount, hasTrainingRecord, listEmptyAccounts } from "./queries.mjs";

export function pruneEmptyAccounts(now = Date.now()) {
  const cutoff = new Date(now - emptyAccountRetentionDays * 24 * 60 * 60 * 1000).toISOString();
  let removed = 0;
  for (const { id } of listEmptyAccounts.all(cutoff)) {
    if (hasTrainingRecord.get(id, id)) continue;
    deleteAccount.run(id);
    removed += 1;
  }
  if (removed) console.log(`Removed ${removed} empty anonymous accounts older than ${emptyAccountRetentionDays} days.`);
  return removed;
}

async function runHousekeeping() {
  try {
    await removeExpiredMedia();
    pruneEmptyAccounts();
  } catch (error) {
    console.warn("Housekeeping failed:", error?.message || error);
  }
}

export function startHousekeeping(intervalMs = 10 * 60 * 1000) {
  void runHousekeeping();
  return setInterval(runHousekeeping, intervalMs).unref();
}
