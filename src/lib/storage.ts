import { useEffect, useState } from "react";
import { type ActivityItem } from "../types";

export function useSavedState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = window.localStorage.getItem(key);
      return stored ? (JSON.parse(stored) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // The app remains usable if browser storage is disabled or full.
    }
  }, [key, value]);
  return [value, setValue] as const;
}

/** Reads a saved value without writing anything back (unlike useSavedState, which stores its default). */
export function readSavedValue<T>(key: string, fallback: T): T {
  try {
    const stored = window.localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function recordActivity(setActivity: React.Dispatch<React.SetStateAction<ActivityItem[]>>, action: string, area: string) {
  setActivity((items) => [{ id: crypto.randomUUID(), date: new Date().toISOString(), action, area }, ...items].slice(0, 300));
}
