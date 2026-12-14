import { useEffect } from "react";
import { type MoodCheckIn, type Page } from "../types";
import { localDateKey } from "./dates";
import { updatePreferences, usePreferences } from "./preferences";

/**
 * Sends the daily check-in reminder while the app is open: once a day, at or after the chosen
 * time, and only if there's no check-in yet today. Uses a system notification when allowed,
 * otherwise the in-app toast.
 */
export function useDailyReminder(checkIns: MoodCheckIn[], showToast: (message: string, goTo: Page) => void) {
  const preferences = usePreferences();
  useEffect(() => {
    if (!preferences.reminderEnabled) return;
    const check = () => {
      const now = new Date();
      const today = localDateKey(now);
      const [hours, minutes] = preferences.reminderTime.split(":").map(Number);
      const due = now.getHours() > hours || (now.getHours() === hours && now.getMinutes() >= minutes);
      if (!due || preferences.lastReminder === today || checkIns.some((item) => item.date === today)) return;
      updatePreferences({ lastReminder: today });
      const message = "A gentle reminder: how are you feeling today? A check-in takes a few seconds.";
      if ("Notification" in window && Notification.permission === "granted" && document.visibilityState !== "visible") {
        try { new Notification("Manasika", { body: message, silent: true }); return; } catch { /* fall back to the toast */ }
      }
      showToast(message, "mood");
    };
    check();
    const id = window.setInterval(check, 30_000);
    return () => window.clearInterval(id);
  }, [preferences.reminderEnabled, preferences.reminderTime, preferences.lastReminder, checkIns, showToast]);
}
