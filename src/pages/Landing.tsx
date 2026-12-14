import { useEffect, useState } from "react";
import { useReveal } from "../lib/useReveal";
import { useAuth } from "../lib/auth";
import { useT } from "../lib/i18n";
import { updatePreferences, usePreferences } from "../lib/preferences";
import { Icon } from "../components/Icon";
import { hrefFor } from "../lib/router";
import { Button, Kicker, Logo } from "../components/ui";
import { type IconName, type Page } from "../types";

const pillars: { title: string; text: string; icon: IconName; links: [Page, string][] }[] = [
  { title: "Understand", icon: "book", text: "Make sense of emotions and patterns through accessible psychology.", links: [["discover", "Read short articles"], ["scenario", "Practise real situations"]] },
  { title: "Reflect", icon: "journal", text: "Pause, write, and listen to yourself without pressure or judgement.", links: [["reflection", "Write a reflection"], ["mood", "Check in with your mood"]] },
  { title: "Grow", icon: "growth", text: "Turn small insights into boundaries, habits, and a future that feels yours.", links: [["growth", "Set a small goal"], ["student", "Plan your study week"]] },
];

const features: [Page, IconName, string, string][] = [
  ["companion", "spark", "AI Companion", "Talk things through, any time of day."],
  ["creative", "palette", "Creative Space", "Write, draw, and record to unwind."],
  ["mood", "mood", "Mood Journey", "Notice patterns without scores or labels."],
  ["peace", "leaf", "Peace Corner", "Breathing, grounding and gentle rest."],
  ["student", "student", "Student Life", "Practical help for study and future stress."],
  ["cosmic", "moon", "Cosmic Corner", "Playful, positive self-discovery."],
];

const landingLinks: [Page, string][] = [["discover", "Discover"], ["peace", "Peace Corner"], ["student", "Student Life"], ["cosmic", "Cosmic Corner"], ["contact", "Contact Us"]];

export function Landing({ setPage }: { setPage: (p: Page) => void }) {
  const t = useT();
  const { language } = usePreferences();
  const account = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);
  const link = ([page, label]: [Page, string]) => (
    <a key={page} href={hrefFor(page)} onClick={(event) => { event.preventDefault(); setMenuOpen(false); setPage(page); }}>{t(label)}</a>
  );
  const revealRef = useReveal<HTMLDivElement>();
  const languageToggle = (
    <button type="button" className="language-toggle" lang={language === "hi" ? "en" : "hi"} onClick={() => updatePreferences({ language: language === "hi" ? "en" : "hi" })} aria-label={language === "hi" ? "Switch to English" : "हिन्दी में देखें"}>
      {language === "hi" ? "English" : "हिन्दी"}
    </button>
  );
  return (
    <div className="landing" ref={revealRef}>
      <header className="landing-nav">
        <Logo onClick={() => setPage("home")} />
        <nav aria-label="Main">{landingLinks.map(link)}</nav>
        <button type="button" className="icon-btn landing-menu-btn" aria-label={t(menuOpen ? "Close menu" : "Open menu")} aria-expanded={menuOpen} aria-controls="landing-mobile-menu" onClick={() => setMenuOpen(!menuOpen)}>
          <Icon name={menuOpen ? "close" : "menu"} />
        </button>
        {menuOpen && (
          <>
            <button type="button" className="landing-menu-scrim" aria-label={t("Close menu")} onClick={() => setMenuOpen(false)} />
            <nav id="landing-mobile-menu" className="landing-mobile-menu" aria-label="Main">
              {landingLinks.map(link)}
              {languageToggle}
              <Button variant="secondary" onClick={() => { setMenuOpen(false); setPage(account.status === "signed-in" ? "dashboard" : "auth"); }}>{account.status === "signed-in" ? t("Open my space") : t("Sign in")}</Button>
              <Button onClick={() => { setMenuOpen(false); setPage("onboarding"); }}>{t("Begin your journey")}</Button>
            </nav>
          </>
        )}
        <div className="landing-actions">
          {languageToggle}
          <Button variant="ghost" onClick={() => setPage(account.status === "signed-in" ? "dashboard" : "auth")}>
            {account.status === "signed-in" ? t("Open my space") : t("Sign in")}
          </Button>
          <Button onClick={() => setPage("onboarding")}>{t("Begin your journey")}</Button>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="hero-copy">
            <Kicker>{t("Your quiet corner on a noisy day")}</Kicker>
            <h1>
              {t("Your past shaped you.")}
              <br />
              <em>{t("It doesn’t have to define you.")}</em>
            </h1>
            <p>
              {t("A little space to understand yourself, navigate college life, and become the person you want to be.")}
            </p>
            <div className="hero-actions">
              <Button onClick={() => setPage("onboarding")} icon="arrow">
                {t("Begin your journey")}
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  document.getElementById("explore")?.scrollIntoView({ behavior: "smooth" })
                }
              >
                {t("Explore Manasika")}
              </Button>
            </div>
            <div className="trust-row">
              <span>
                <Icon name="lock" />
                {t("Private by design")}
              </span>
              <span>
                <Icon name="heart" />
                {t("Made for student life")}
              </span>
            </div>
          </div>
          <div className="hero-visual">
            <div className="hero-orbit orbit-one" />
            <div className="hero-orbit orbit-two" />
            <div className="photo-frame">
              <img
                src="https://images.unsplash.com/photo-1517971129774-8a2b38fa128e?auto=format&fit=crop&w=1000&q=85"
                alt={t("A student taking a calm moment to write in a journal by a window")}
              />
            </div>
            <div className="floating-card float-top">
              <span className="mini-icon">
                <Icon name="spark" />
              </span>
              <p>{t("Today’s reminder")}</p>
              <b>{t("You don’t have to solve everything today.")}</b>
            </div>
            <div className="floating-card float-bottom">
              <span className="tiny-orb" />
              <p>{t("One gentle check-in")}</p>
              <b>{t("How are you, really?")}</b>
            </div>
            <div className="botanical botanical-a">⌇</div>
            <div className="botanical botanical-b">⌇</div>
          </div>
        </section>
        <section className="intro-strip" id="explore" data-reveal>
          <Kicker>{t("What is Manasika?")}</Kicker>
          <h2>{t("A thoughtful companion for the days you’re growing through.")}</h2>
          <p>
            {t("Not a clinic. Not a productivity race. A private, evidence-informed space where your inner life and student life can breathe together.")}
          </p>
        </section>
        <section className="pillars" data-reveal>
          {pillars.map((pillar, i) => (
            <article key={pillar.title} className={`pillar pillar-${i + 1}`}>
              <span>{String(i + 1).padStart(2, "0")}</span>
              <Icon name={pillar.icon} size={29} />
              <h3>{t(pillar.title)}</h3>
              <p>{t(pillar.text)}</p>
              <ul className="pillar-links" aria-label={t("{name} in Manasika", { name: t(pillar.title) })}>
                {pillar.links.map(([page, label]) => (
                  <li key={page}>
                    <a href={hrefFor(page)} onClick={(event) => { event.preventDefault(); setPage(page); }}>
                      {t(label)} <Icon name="arrow" size={14} />
                    </a>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </section>
        <section className="feature-editorial" data-reveal>
          <div>
            <Kicker>{t("Made for your real life")}</Kicker>
            <h2>
              {t("Care for your mind.")}
              <br />
              {t("Make college feel lighter.")}
            </h2>
            <p>
              {t("From exam pressure and uncertain futures to relationships, routines, and rest—find support that meets you where you are.")}
            </p>
            <Button variant="secondary" onClick={() => setPage("dashboard")} icon="arrow">
              {t("Visit your space")}
            </Button>
          </div>
          <div className="feature-grid">
            {features.map(([page, icon, title, text]) => (
              <button key={page} type="button" onClick={() => setPage(page)}>
                <Icon name={icon} />
                <span>
                  <b>{t(title)}</b>
                  <small>{t(text)}</small>
                </span>
                <Icon name="arrow" />
              </button>
            ))}
          </div>
        </section>
      </main>
      <footer className="landing-footer">
        <Logo onClick={() => setPage("home")} />
        <p>
          {t("“A little space for your mind, a little kindness for yourself, and a little hope for tomorrow.”")}
        </p>
        <div className="landing-footer-links"><span>{t("Educational wellness support, not medical care.")}</span><button onClick={() => setPage("contact")}>{t("Contact Us")} <Icon name="arrow" size={14} /></button></div>
      </footer>
    </div>
  );
}
