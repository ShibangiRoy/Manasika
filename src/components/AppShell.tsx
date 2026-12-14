import { useEffect, useRef, useState } from "react";
import { navItems } from "../data/content";
import { preloadPage } from "../lib/lazyPages";
import { useT } from "../lib/i18n";
import { usePreferences } from "../lib/preferences";
import { hrefFor } from "../lib/router";
import { type Page, type UserProfile } from "../types";
import { Icon } from "./Icon";
import { Logo } from "./ui";

const cosmicPages: (Page | "not-found")[] = ["cosmic", "zodiac-atlas", "tarot", "astro-graph", "astro-graph-maximal"];

function isActive(item: Page, page: Page | "not-found") {
  return page === item || (item === "cosmic" && cosmicPages.includes(page));
}

export function AppShell({
  page,
  setPage,
  children,
  openSettings,
  profile,
}: {
  page: Page | "not-found";
  setPage: (p: Page) => void;
  children: React.ReactNode;
  openSettings: () => void;
  profile: UserProfile;
}) {
  const t = useT();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { cosmicEnabled } = usePreferences();
  const visibleNav = navItems.filter((item) => cosmicEnabled || item.id !== "cosmic");
  const menuButton = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  // Mobile drawer: Escape closes it, the page behind doesn't scroll, focus returns to the menu button.
  useEffect(() => {
    if (!mobileOpen) {
      if (wasOpen.current) menuButton.current?.focus();
      wasOpen.current = false;
      return;
    }
    wasOpen.current = true;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setMobileOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  const navLink = (item: (typeof navItems)[number], onNavigate?: () => void) => {
    const active = isActive(item.id, page);
    return (
      <a
        key={item.id}
        href={hrefFor(item.id)}
        className={active ? "active" : ""}
        aria-current={active ? "page" : undefined}
        onPointerEnter={() => preloadPage(item.id)}
        onFocus={() => preloadPage(item.id)}
        onClick={(event) => {
          onNavigate?.();
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
          event.preventDefault();
          setPage(item.id);
        }}
      >
        <Icon name={item.icon} />
        <span>{t(item.label)}</span>
      </a>
    );
  };

  return (
    <div className="app-shell">
      <header className="mobile-header">
        <Logo onClick={() => setPage("home")} />
        <button ref={menuButton} className="icon-btn" aria-label={t("Open menu")} aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}>
          <Icon name="menu" />
        </button>
      </header>
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-head">
          <Logo onClick={() => setPage("home")} />
          <button className="icon-btn mobile-only" aria-label={t("Close menu")} onClick={() => setMobileOpen(false)}>
            <Icon name="close" />
          </button>
        </div>
        <nav className="side-nav" aria-label={t("Main navigation")}>
          {visibleNav.map((item) => navLink(item, () => setMobileOpen(false)))}
        </nav>
        <button className="profile-card" onClick={openSettings}>
          <span className="avatar">{profile.name.trim().slice(0, 1).toUpperCase() || "M"}</span>
          <span>
            <b>{profile.name || t("Your space")}</b>
            <small>{t("View preferences")}</small>
          </span>
          <Icon name="settings" size={17} />
        </button>
      </aside>
      {mobileOpen && <button className="scrim" aria-label={t("Close menu")} onClick={() => setMobileOpen(false)} />}
      <main className="app-main" id="main-content">{children}</main>
      <nav className="bottom-nav" aria-label={t("Mobile navigation")}>
        {visibleNav.slice(0, 4).map((item) => navLink(item))}
        <button onClick={() => setMobileOpen(true)} aria-expanded={mobileOpen}>
          <Icon name="menu" />
          <span>{t("More")}</span>
        </button>
      </nav>
    </div>
  );
}
