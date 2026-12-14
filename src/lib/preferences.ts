import { useSyncExternalStore } from "react";
import { subscribeSaved, writeSavedValue } from "./storage";

export type Preferences = {
  /** Show Cosmic Corner in navigation and on My Space. */
  cosmicEnabled: boolean;
  /** Daily check-in reminder (shown while Manasika is open in a tab). */
  reminderEnabled: boolean;
  reminderTime: string; // "HH:MM"
  /** Interface language. Articles and practices are English-only for now. */
  language: Language;
  /** Local date (YYYY-MM-DD) of the last reminder, so it's sent at most once a day. */
  lastReminder?: string;
};

export type Language = "en" | "hi";

const KEY = "manasika.preferences.v1";
const defaults: Preferences = { cosmicEnabled: true, reminderEnabled: false, reminderTime: "20:00", language: "en" };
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
/** Current preferences outside React (document titles, announcements). */
export function getPreferences(): Preferences {
  return read();
}

/** Subscribe outside React; returns an unsubscribe function. */
export function subscribePreferences(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function updatePreferences(patch: Partial<Preferences>) {
  cache = { ...read(), ...patch };
  writeSavedValue(KEY, cache);
  listeners.forEach((listener) => listener());
}

export function resetPreferences() {
  cache = { ...defaults };
  writeSavedValue(KEY, undefined);
  listeners.forEach((listener) => listener());
}

// Preferences changed in another tab or on another device: reload them.
if (typeof window !== "undefined") {
  subscribeSaved(KEY, () => {
    cache = null;
    listeners.forEach((listener) => listener());
  });
}

export function usePreferences(): Preferences {
  return useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
    read,
    () => defaults,
  );
}
