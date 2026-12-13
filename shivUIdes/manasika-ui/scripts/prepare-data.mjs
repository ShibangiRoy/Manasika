// Builds the API's SQLite data (datasets, retrieval tables) ahead of time, e.g. during
// `docker build`, so a fresh container starts without re-importing every dataset.
// Usage: MANASIKA_MEDIA_DATA_DIR=/app/data node scripts/prepare-data.mjs   (requires dist/)
const started = Date.now();
const { database, trainingDatabase } = await import("../server/database.mjs");
await import("../server/queries.mjs"); // runs every dataset sync on import
database.exec("PRAGMA wal_checkpoint(TRUNCATE)");
trainingDatabase.exec("PRAGMA wal_checkpoint(TRUNCATE)");
database.close();
trainingDatabase.close();
console.log(`Prepared API data in ${((Date.now() - started) / 1000).toFixed(1)}s.`);
