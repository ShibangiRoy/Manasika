import { type ComponentType, type LazyExoticComponent, lazy } from "react";
import { type Page } from "../types";

// oxlint-disable-next-line no-explicit-any -- React's own lazy() typing uses ComponentType<any>
type AnyComponent = ComponentType<any>;

/** React.lazy with a preload() so navigation can fetch a section before it's clicked. */
function lazyPage<T extends AnyComponent>(load: () => Promise<{ default: T }>) {
  let promise: Promise<{ default: T }> | null = null;
  const once = () => (promise ??= load());
  const component = lazy(once) as LazyExoticComponent<T> & { preload: () => Promise<unknown> };
  component.preload = once;
  return component;
}

// Heavy sections load on demand; the rest stay in the main bundle.
export const Creative = lazyPage(() => import("../pages/creative/Creative").then((m) => ({ default: m.Creative })));
export const Companion = lazyPage(() => import("../pages/Companion").then((m) => ({ default: m.Companion })));
export const Cosmic = lazyPage(() => import("../pages/cosmic/Cosmic").then((m) => ({ default: m.Cosmic })));
export const ZodiacAtlas = lazyPage(() => import("../pages/cosmic/ZodiacAtlas").then((m) => ({ default: m.ZodiacAtlas })));
export const TarotZone = lazyPage(() => import("../pages/cosmic/TarotZone").then((m) => ({ default: m.TarotZone })));
export const AstrologyGraph = lazyPage(() => import("../pages/cosmic/AstrologyGraph").then((m) => ({ default: m.AstrologyGraph })));
export const MaximalAstrologyGraph = lazyPage(() => import("../pages/cosmic/AstrologyGraph").then((m) => ({ default: m.MaximalAstrologyGraph })));
export const Auth = lazyPage(() => import("../pages/Auth").then((m) => ({ default: m.Auth })));
export const Community = lazyPage(() => import("../pages/Community").then((m) => ({ default: m.Community })));

const preloaders: Partial<Record<Page, () => Promise<unknown>>> = {
  creative: Creative.preload,
  companion: Companion.preload,
  cosmic: Cosmic.preload,
  "zodiac-atlas": ZodiacAtlas.preload,
  tarot: TarotZone.preload,
  "astro-graph": AstrologyGraph.preload,
  "astro-graph-maximal": MaximalAstrologyGraph.preload,
  community: Community.preload,
  auth: Auth.preload,
};

/** Starts downloading a section's code (e.g. on nav hover or focus). Safe to call repeatedly. */
export function preloadPage(page: Page) {
  void preloaders[page]?.().catch(() => {});
}
