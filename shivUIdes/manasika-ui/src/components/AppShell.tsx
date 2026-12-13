import { useState } from "react";
import { navItems } from "../data/content";
import { type Page, type UserProfile } from "../types";
import { Icon } from "./Icon";
import { Logo } from "./ui";

export function AppShell({
  page,
  setPage,
  children,
  openSettings,
  profile,
}: {
  page: Page;
  setPage: (p: Page) => void;
  children: React.ReactNode;
  openSettings: () => void;
  profile: UserProfile;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <div className="app-shell">
      <header className="mobile-header">
        <Logo onClick={() => setPage("home")} />
        <button className="icon-btn" aria-label="Open menu" onClick={() => setMobileOpen(true)}>
          <Icon name="menu" />
        </button>
      </header>
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-head">
          <Logo onClick={() => setPage("home")} />
          <button
            className="icon-btn mobile-only"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
          >
            <Icon name="close" />
          </button>
        </div>
        <nav className="side-nav" aria-label="Main navigation">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={page === item.id || (item.id === "cosmic" && ["zodiac-atlas", "tarot", "astro-graph", "astro-graph-maximal"].includes(page)) ? "active" : ""}
              onClick={() => {
                setPage(item.id);
                setMobileOpen(false);
              }}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <button className="profile-card" onClick={openSettings}>
          <span className="avatar">{profile.name.trim().slice(0, 1).toUpperCase() || "M"}</span>
          <span>
            <b>{profile.name || "Your space"}</b>
            <small>View preferences</small>
          </span>
          <Icon name="settings" size={17} />
        </button>
      </aside>
      {mobileOpen && (
        <button className="scrim" aria-label="Close menu" onClick={() => setMobileOpen(false)} />
      )}
      <main className="app-main">{children}</main>
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {navItems.slice(0, 4).map((item) => (
          <button
            key={item.id}
            className={page === item.id || (item.id === "cosmic" && ["zodiac-atlas", "tarot", "astro-graph", "astro-graph-maximal"].includes(page)) ? "active" : ""}
            onClick={() => setPage(item.id)}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </button>
        ))}
        <button onClick={() => setMobileOpen(true)}>
          <Icon name="menu" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
