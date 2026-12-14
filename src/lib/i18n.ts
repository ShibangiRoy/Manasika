import { useCallback } from "react";
import { hi } from "../data/i18n/hi";
import { getPreferences, subscribePreferences, usePreferences, type Language } from "./preferences";

/**
 * Tiny i18n layer. Strings are keyed by their English text, so untranslated text simply shows
 * in English, and English needs no dictionary. `{name}` placeholders are filled from `vars`.
 *
 *   const t = useT();
 *   t("Welcome to your space.")
 *   t("{count} small moments this week", { count: 3 })
 */
const dictionaries: Record<Language, Record<string, string>> = { en: {}, hi };

export const languages: { id: Language; label: string; native: string }[] = [
  { id: "en", label: "English", native: "English" },
  { id: "hi", label: "Hindi", native: "हिन्दी" },
];

function currentLanguage(): Language {
  const language = getPreferences().language;
  return language in dictionaries ? language : "en";
}

function format(text: string, vars?: Record<string, string | number>) {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
}

export function translate(text: string, vars?: Record<string, string | number>, language: Language = currentLanguage()) {
  return format(dictionaries[language][text] ?? text, vars);
}

export type Translate = (text: string, vars?: Record<string, string | number>) => string;

/** Returns `t()` for the current language; components re-render when the language changes. */
export function useT(): Translate {
  const { language } = usePreferences();
  const active: Language = language in dictionaries ? language : "en";
  return useCallback((text: string, vars?: Record<string, string | number>) => translate(text, vars, active), [active]);
}

/** Locale for dates and numbers. */
export function localeFor(language: Language = currentLanguage()) {
  return language === "hi" ? "hi-IN" : "en-IN";
}

/** Keeps <html lang> in step with the chosen language (screen readers and fonts rely on it). */
export function syncDocumentLanguage() {
  const apply = () => { document.documentElement.lang = currentLanguage(); };
  apply();
  return subscribePreferences(apply);
}
