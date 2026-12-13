import { useCallback, useEffect, useState } from "react";
import { type Page } from "../types";

/** Every page's URL and document title. Paths are relative to the app's base URL. */
export const routes: Record<Page, { path: string; title: string }> = {
  home: { path: "/", title: "Manasika | Student Wellness" },
  onboarding: { path: "/welcome", title: "Welcome" },
  dashboard: { path: "/space", title: "My Space" },
  discover: { path: "/discover", title: "Discover" },
  reflection: { path: "/reflection", title: "Reflection" },
  mood: { path: "/mood", title: "Mood Journey" },
  scenario: { path: "/scenarios", title: "Scenarios" },
  peace: { path: "/peace", title: "Peace Corner" },
  student: { path: "/student-life", title: "Student Life" },
  creative: { path: "/creative", title: "Creative Space" },
  cosmic: { path: "/cosmic", title: "Cosmic Corner" },
  "zodiac-atlas": { path: "/cosmic/atlas", title: "Zodiac Atlas · Cosmic Corner" },
  tarot: { path: "/cosmic/tarot", title: "Tarot · Cosmic Corner" },
  "astro-graph": { path: "/cosmic/graph", title: "Planetary Graph · Cosmic Corner" },
  "astro-graph-maximal": { path: "/cosmic/graph/maximal", title: "Maximal Planetary Graph · Cosmic Corner" },
  growth: { path: "/growth", title: "My Growth" },
  companion: { path: "/companion", title: "AI Companion" },
  support: { path: "/support", title: "Find Support" },
  contact: { path: "/contact", title: "Contact" },
  community: { path: "/community", title: "Community" },
};

/** Old or alternative paths that should open a page. */
const aliases: Record<string, Page> = { "/dashboard": "dashboard", "/onboarding": "onboarding", "/scenario": "scenario", "/student": "student" };

export type Route = { page: Page | "not-found"; path: string };

const base = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(pathname: string) {
  const path = base && pathname.startsWith(base) ? pathname.slice(base.length) : pathname;
  const clean = path.replace(/\/+$/, "") || "/";
  try {
    return decodeURIComponent(clean).toLowerCase();
  } catch {
    return clean.toLowerCase();
  }
}

export function pageFromPath(pathname: string): Page | "not-found" {
  const path = stripBase(pathname);
  const match = (Object.keys(routes) as Page[]).find((page) => routes[page].path === path);
  return match ?? aliases[path] ?? "not-found";
}

export function hrefFor(page: Page) {
  return `${base}${routes[page].path}`;
}

export function titleFor(page: Page | "not-found") {
  if (page === "not-found") return "Page not found · Manasika";
  return page === "home" ? routes.home.title : `${routes[page].title} · Manasika`;
}

type Listener = (route: Route) => void;
const listeners = new Set<Listener>();
function currentRoute(): Route {
  return { page: pageFromPath(window.location.pathname), path: window.location.pathname };
}

/** Navigates to a page, adding a history entry (or replacing the current one). */
export function navigate(page: Page, { replace = false } = {}) {
  const href = hrefFor(page);
  if (window.location.pathname !== href) {
    window.history[replace ? "replaceState" : "pushState"]({ page }, "", href);
  }
  const route = currentRoute();
  listeners.forEach((listener) => listener(route));
}

/** The current route; re-renders on navigate() and on browser Back/Forward. */
export function useRoute() {
  const [route, setRoute] = useState<Route>(currentRoute);
  useEffect(() => {
    const onChange: Listener = (next) => setRoute(next);
    const onPop = () => onChange(currentRoute());
    listeners.add(onChange);
    window.addEventListener("popstate", onPop);
    return () => {
      listeners.delete(onChange);
      window.removeEventListener("popstate", onPop);
    };
  }, []);
  useEffect(() => {
    document.title = titleFor(route.page);
  }, [route.page]);
  return route;
}

/** Click handler for links rendered as <a href>, keeping new-tab and modifier clicks native. */
export function useLinkHandler() {
  return useCallback((event: React.MouseEvent<HTMLAnchorElement>, page: Page) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(page);
  }, []);
}
