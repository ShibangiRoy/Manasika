import { useCallback, useEffect, useRef, useState } from "react";
import { type ActivityItem } from "../types";

/**
 * Saved state. localStorage is always the local copy (guests, offline, fast first paint).
 * For signed-in people, src/lib/sync.ts mirrors these keys to Firestore and writes remote
 * changes back through `writeSavedValue(..., "remote")`, which updates every hook using the key.
 */
type Origin = "local" | "remote";
type Listener = (raw: string | null, origin: Origin) => void;
const listeners = new Map<string, Set<Listener>>();
const changeListeners = new Set<(key: string, raw: string | null) => void>();

function readRaw(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; }
}

function parse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try { return JSON.parse(raw) as T; } catch { return fallback; }
}

/**
 * Writes a value and tells every hook using the key. Local writes are also reported to the
 * sync engine; remote writes are not (they came from the account).
 */
export function writeSavedRaw(key: string, raw: string | null, origin: Origin = "local") {
  if (readRaw(key) === raw) return;
  try {
    if (raw === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, raw);
  } catch {
    // The app remains usable if browser storage is disabled or full.
  }
  listeners.get(key)?.forEach((listener) => listener(raw, origin));
  if (origin === "local") changeListeners.forEach((listener) => listener(key, raw));
}

export function writeSavedValue(key: string, value: unknown, origin: Origin = "local") {
  writeSavedRaw(key, value === undefined ? null : JSON.stringify(value), origin);
}

/** Called for every local change to a saved key (used by the sync engine). */
export function onSavedChange(listener: (key: string, raw: string | null) => void) {
  changeListeners.add(listener);
  return () => { changeListeners.delete(listener); };
}

/** Follow one saved key, including changes from other tabs and the account. */
export function subscribeSaved(key: string, listener: Listener) {
  let set = listeners.get(key);
  if (!set) { set = new Set(); listeners.set(key, set); }
  set.add(listener);
  return () => { set.delete(listener); };
}

// Another tab changed something: show it here too.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key && event.storageArea === window.localStorage) listeners.get(event.key)?.forEach((listener) => listener(event.newValue, "remote"));
  });
}

export function useSavedState<T>(key: string, initial: T) {
  const initialRef = useRef(initial);
  const [value, setValue] = useState<T>(() => parse(readRaw(key), initial));

  // Follow changes made elsewhere (another component, another tab, or the account).
  useEffect(() => subscribeSaved(key, (raw) => setValue(parse(raw, initialRef.current))), [key]);

  // Save. A value that came from elsewhere is already stored, so this is then a no-op.
  useEffect(() => { writeSavedValue(key, value); }, [key, value]);

  const update = useCallback((next: React.SetStateAction<T>) => setValue(next), []);
  return [value, update] as const;
}

/** Reads a saved value without writing anything back (unlike useSavedState, which stores its default). */
export function readSavedValue<T>(key: string, fallback: T): T {
  return parse(readRaw(key), fallback);
}

export function recordActivity(setActivity: React.Dispatch<React.SetStateAction<ActivityItem[]>>, action: string, area: string) {
  setActivity((items) => [{ id: crypto.randomUUID(), date: new Date().toISOString(), action, area }, ...items].slice(0, 300));
}
