import { useSyncExternalStore } from "react";

export type Preferences = {
  /** Show Cosmic Corner in navigation and on My Space. */
  cosmicEnabled: boolean;
  /** Daily check-in reminder (shown while Manasika is open in a tab). */
  reminderEnabled: boolean;
  reminderTime: string; // "HH:MM"
  /** Local date (YYYY-MM-DD) of the last reminder, so it's sent at most once a day. */
  lastReminder?: string;
};

const KEY = "manasika.preferences.v1";
const defaults: Preferences = { cosmicEnabled: true, reminderEnabled: false, reminderTime: "20:00" };
const listeners = new Set<() => void>();
let cache: Preferences | null = null;

function read(): Preferences {
  if (cache) return cache;
  try {
    cache = { ...defaults, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Preferences>) };
  } catch {
    cache = { ...defaults };
  }
  return cache;
}

/** Updates preferences everywhere at once (Settings, navigation, My Space, reminders). */
export function updatePreferences(patch: Partial<Preferences>) {
  cache = { ...read(), ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* storage unavailable: keep in memory */ }
  listeners.forEach((listener) => listener());
}

export function resetPreferences() {
  cache = { ...defaults };
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  listeners.forEach((listener) => listener());
}

export function usePreferences(): Preferences {
  return useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
    read,
    () => defaults,
  );
}
