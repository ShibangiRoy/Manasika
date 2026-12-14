import { useEffect, useRef, useState } from "react";
import { useT } from "../lib/i18n";

/**
 * After each navigation (not the first page load), moves focus to the new page's main heading
 * and announces the page to screen readers, the way a full page load would.
 */
export function useRouteFocus(routeKey: string, title: string) {
  const [announcement, setAnnouncement] = useState("");
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: "auto" });
    // Wait a frame so the new page (and any transition) has rendered.
    const frame = window.requestAnimationFrame(() => {
      const heading = document.querySelector<HTMLElement>("#main-content h1, main h1, h1");
      if (heading) {
        if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
        heading.focus({ preventScroll: true });
      }
      setAnnouncement(title);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [routeKey, title]);
  return announcement;
}

/** Polite live region for route changes. Rendered once at the app root. */
export function RouteAnnouncer({ message }: { message: string }) {
  return (
    <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
      {message}
    </div>
  );
}

/** First focusable element on every page: jumps keyboard users past the navigation. */
export function SkipLink() {
  const t = useT();
  return (
    <a className="skip-link" href="#main-content" onClick={(event) => {
      const main = document.getElementById("main-content");
      if (!main) return;
      event.preventDefault();
      main.setAttribute("tabindex", "-1");
      main.focus();
    }}>
      {t("Skip to content")}
    </a>
  );
}
