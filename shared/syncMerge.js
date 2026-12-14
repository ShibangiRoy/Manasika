// Merging a device's guest data into an account (first sign-in on a device).
// Plain dependency-free JavaScript so the browser and the Node tests share it.
// Tests: tests/syncMerge.test.mjs.
//
// Rules (issue #24):
// - check-ins merge by day; reflections, goals, tasks, posts and activity merge by id
// - the profile prefers the account's values and fills gaps from the device
// - running the merge twice gives the same result (no duplicates)

const isEmpty = (value) =>
  value === undefined || value === null || value === "" ||
  (Array.isArray(value) && value.length === 0) ||
  (typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === 0);

function unionStrings(remote, local) {
  return [...new Set([...remote, ...local])];
}

/** Union of records by key; the account's copy wins on conflicts, device-only records are appended. */
function unionBy(remote, local, keyOf, combine = (account) => account) {
  const byKey = new Map(remote.map((item) => [keyOf(item), item]));
  const merged = remote.map((item) => item);
  for (const item of local) {
    const key = keyOf(item);
    if (!byKey.has(key)) {
      byKey.set(key, item);
      merged.push(item);
    } else {
      const index = merged.findIndex((existing) => keyOf(existing) === key);
      merged[index] = combine(merged[index], item);
    }
  }
  return merged;
}

function mergeProfile(remote, local) {
  const merged = { ...local, ...Object.fromEntries(Object.entries(remote).filter(([, value]) => !isEmpty(value))) };
  for (const field of ["likes", "dislikes", "supportGoals"]) {
    if (Array.isArray(remote[field]) || Array.isArray(local[field])) merged[field] = unionStrings(remote[field] ?? [], local[field] ?? []);
  }
  return merged;
}

function mergeCheckIn(account, device) {
  return {
    ...account,
    tags: account.tags?.length ? account.tags : device.tags ?? [],
    note: account.note || device.note || "",
  };
}

function mergeReadingProgress(remote, local) {
  const merged = { ...local };
  for (const [id, entry] of Object.entries(remote)) {
    const other = merged[id];
    if (!other) { merged[id] = entry; continue; }
    const earliest = (a, b) => (!a ? b : !b ? a : a < b ? a : b);
    merged[id] = { openedAt: earliest(entry.openedAt, other.openedAt), ...(entry.readAt || other.readAt ? { readAt: earliest(entry.readAt, other.readAt) } : {}) };
  }
  return merged;
}

const idOf = (item) => (item && typeof item === "object" && "id" in item ? String(item.id) : JSON.stringify(item));

/** Merges one stored key. `remote` is the account's value (undefined when the account has none). */
export function mergeValue(key, remote, local) {
  if (remote === undefined || isEmpty(remote)) return local;
  if (local === undefined || isEmpty(local)) return remote;

  if (key === "manasika.profile.v1") return mergeProfile(remote, local);
  if (key === "manasika.checkins.v1") return unionBy(remote, local, (item) => item.date, mergeCheckIn);
  if (key === "manasika.discover.progress.v1") return mergeReadingProgress(remote, local);
  if (key === "manasika.activity.v1") {
    return unionBy(remote, local, idOf).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 300);
  }
  if (key === "manasika.preferences.v1") return { ...local, ...remote };

  if (Array.isArray(remote) && Array.isArray(local)) {
    return remote.every((item) => typeof item === "string") && local.every((item) => typeof item === "string")
      ? unionStrings(remote, local)
      : unionBy(remote, local, idOf);
  }
  // Single values (birth date, sign, focus rhythm…): the account's value wins.
  return remote;
}

/** Keys that hold personal data and follow the account. Device-only settings are left out. */
export function isSyncedKey(key) {
  return key.startsWith("manasika.") && !key.startsWith("manasika.sync.") && !deviceOnlyKeys.has(key);
}

// Notification permission is per browser, so "notify me" stays on the device that granted it.
const deviceOnlyKeys = new Set(["manasika.student.focusnotify.v1"]);
