import type { Unsubscribe } from "firebase/firestore";
import { isSyncedKey, mergeValue } from "../../shared/syncMerge.js";
import { getFirebase } from "./firebase";
import { onSavedChange, readSavedValue, writeSavedRaw } from "./storage";

/**
 * Keeps a signed-in person's saved data in Firestore (users/{uid}/state/{key}) and in step
 * across tabs and devices. localStorage stays the local copy; Firestore's offline cache queues
 * writes made without a connection.
 *
 * Values are stored as JSON strings: Firestore can't hold nested arrays, and this keeps the
 * stored shape identical to the browser's.
 */
const OWNER_KEY = "manasika.sync.owner.v1";
/** When someone declines to bring guest data in, it's kept here (on this device only, included in exports). */
const GUEST_BACKUP_KEY = "manasika.sync.guest-backup.v1";
const STATE_COLLECTION = "state";
/** Firestore's document limit is 1 MiB; stay well below it. */
const MAX_VALUE_BYTES = 900_000;

export type SyncStatus = "off" | "syncing" | "synced" | "error";
let status: SyncStatus = "off";
const statusListeners = new Set<() => void>();
function setStatus(next: SyncStatus) {
  status = next;
  statusListeners.forEach((listener) => listener());
}
export const getSyncStatus = () => status;
export function subscribeSyncStatus(listener: () => void) {
  statusListeners.add(listener);
  return () => { statusListeners.delete(listener); };
}

function localSyncedKeys(): string[] {
  try { return Object.keys(localStorage).filter(isSyncedKey); } catch { return []; }
}

function readRaw(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

/** Keys that hold something a person made (not defaults that components save on first load). */
const personalKeys = [
  "manasika.checkins.v1", "manasika.reflections.v1", "manasika.growth.goals.v1", "manasika.community.posts.v1",
  "manasika.discover.progress.v1", "manasika.cosmic.birthdate.v1", "manasika.cosmic.affirmations.v1",
];

/** True when this device holds personal data that isn't already this account's. */
export function deviceHasGuestData(uid: string) {
  if (readSavedValue<string>(OWNER_KEY, "") === uid) return false;
  const filled = (value: unknown) => (Array.isArray(value) ? value.length > 0 : typeof value === "object" && value ? Object.keys(value).length > 0 : Boolean(value));
  if (personalKeys.some((key) => filled(readSavedValue<unknown>(key, null)))) return true;
  const profile = readSavedValue<{ name?: string; likes?: string[]; dislikes?: string[]; supportGoals?: string[] } | null>("manasika.profile.v1", null);
  return Boolean(profile && (profile.name || profile.likes?.length || profile.dislikes?.length || profile.supportGoals?.length));
}

type Session = { uid: string; stop: () => void };
/** Accounts being deleted: sync must never start again for them (it would re-upload the data). */
const blocked = new Set<string>();
export function blockSync(uid: string) {
  blocked.add(uid);
  stopSync();
}
/** Deletion didn't go ahead (e.g. wrong password): resume syncing. */
export function resumeSync(uid: string) {
  blocked.delete(uid);
  void startSync(uid, true);
}
let session: Session | null = null;

/**
 * Starts syncing for an account. `bringGuestData` decides whether this device's existing data
 * is merged into the account (true) or replaced by the account's (false).
 */
export async function startSync(uid: string, bringGuestData: boolean) {
  if (session?.uid === uid || blocked.has(uid)) return;
  stopSync();
  setStatus("syncing");
  // Register the session before any await, so a second call can't start a parallel engine
  // that nothing would ever stop.
  let stopped = false;
  let unsubscribeSnapshot: Unsubscribe | null = null;
  let unsubscribeLocal: (() => void) | null = null;
  session = {
    uid,
    stop: () => {
      stopped = true;
      unsubscribeSnapshot?.();
      unsubscribeLocal?.();
    },
  };
  const { db } = await getFirebase();
  const { collection, doc, getDocs, onSnapshot, setDoc, deleteDoc } = await import("firebase/firestore");
  if (stopped) return;
  const stateRef = collection(db, "users", uid, STATE_COLLECTION);
  const written = new Map<string, string>(); // what this device last wrote, to ignore its own echoes

  const push = async (key: string, raw: string | null) => {
    if (stopped || !isSyncedKey(key)) return;
    try {
      if (raw === null) {
        await deleteDoc(doc(stateRef, key));
      } else if (raw.length <= MAX_VALUE_BYTES) {
        written.set(key, raw);
        await setDoc(doc(stateRef, key), { json: raw, updatedAt: Date.now() });
      }
    } catch {
      setStatus("error");
    }
  };

  try {
    // 1. Merge once: the account's data, plus this device's guest data if the person agreed.
    const snapshot = await getDocs(stateRef);
    if (stopped) return;
    const remote = new Map<string, unknown>();
    snapshot.forEach((item) => {
      try { remote.set(item.id, JSON.parse(String(item.data().json))); } catch { /* skip unreadable */ }
    });
    const firstTimeHere = readSavedValue<string>(OWNER_KEY, "") !== uid;
    if (firstTimeHere && !bringGuestData) {
      const backup = Object.fromEntries(localSyncedKeys().map((key) => [key, readRaw(key)]));
      writeSavedRaw(GUEST_BACKUP_KEY, JSON.stringify({ savedAt: new Date().toISOString(), data: backup }), "remote");
    }
    const keys = new Set([...remote.keys(), ...localSyncedKeys()]);
    for (const key of keys) {
      if (stopped) return;
      if (!isSyncedKey(key)) continue;
      const localRaw = readRaw(key);
      const local = localRaw ? (JSON.parse(localRaw) as unknown) : undefined;
      const merged = firstTimeHere
        ? bringGuestData ? mergeValue(key, remote.get(key), local) : remote.has(key) ? remote.get(key) : undefined
        : remote.has(key) ? remote.get(key) : local; // returning device: the account is the source of truth
      const mergedRaw = merged === undefined ? null : JSON.stringify(merged);
      if (mergedRaw !== localRaw) writeSavedRaw(key, mergedRaw, "remote");
      const remoteRaw = remote.has(key) ? JSON.stringify(remote.get(key)) : null;
      if (mergedRaw !== null && mergedRaw !== remoteRaw) await push(key, mergedRaw);
    }
    if (stopped) return;
    writeSavedRaw(OWNER_KEY, JSON.stringify(uid), "remote");

    // 2. From now on: local changes go up, other devices' changes come down.
    if (stopped) return;
    unsubscribeLocal = onSavedChange((key, raw) => { void push(key, raw); });
    unsubscribeSnapshot = onSnapshot(stateRef, (changes) => {
      for (const change of changes.docChanges()) {
        const key = change.doc.id;
        if (!isSyncedKey(key)) continue;
        if (change.type === "removed") { writeSavedRaw(key, null, "remote"); continue; }
        const raw = String(change.doc.data().json ?? "");
        if (change.doc.metadata.hasPendingWrites || written.get(key) === raw) continue;
        writeSavedRaw(key, raw, "remote");
      }
      setStatus("synced");
    }, () => setStatus("error"));
    setStatus("synced");
  } catch {
    setStatus("error");
  }
}

export function stopSync() {
  session?.stop();
  session = null;
  setStatus("off");
}

/**
 * After signing out: removes the account's data from this device (it stays in the account),
 * so the next person on a shared computer starts with an empty guest space.
 */
export function clearAccountDataFromDevice({ keepBackup = false } = {}) {
  // Signed out before the first sync finished: keep a local copy so nothing unsynced is lost.
  if (keepBackup) {
    const backup = Object.fromEntries(localSyncedKeys().map((key) => [key, readRaw(key)]));
    writeSavedRaw(GUEST_BACKUP_KEY, JSON.stringify({ savedAt: new Date().toISOString(), data: backup }), "remote");
  }
  // Language and display settings aren't personal; keep them so the device doesn't change language.
  for (const key of localSyncedKeys()) if (key !== "manasika.preferences.v1") writeSavedRaw(key, null, "remote");
  writeSavedRaw(OWNER_KEY, null, "remote");
}

/** Deletes everything this account has synced (used by account deletion). */
export async function deleteSyncedData(uid: string) {
  const { db } = await getFirebase();
  const { collection, getDocs, waitForPendingWrites, writeBatch } = await import("firebase/firestore");
  // Let queued uploads land first, so nothing is re-created after the delete.
  await waitForPendingWrites(db);
  const snapshot = await getDocs(collection(db, "users", uid, STATE_COLLECTION));
  const batch = writeBatch(db);
  snapshot.forEach((item) => batch.delete(item.ref));
  await batch.commit();
}
