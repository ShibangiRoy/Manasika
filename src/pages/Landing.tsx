import { useEffect, useState } from "react";
import { useReveal } from "../lib/useReveal";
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
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);
  const link = ([page, label]: [Page, string]) => (
    <a key={page} href={hrefFor(page)} onClick={(event) => { event.preventDefault(); setMenuOpen(false); setPage(page); }}>{label}</a>
  );
  const revealRef = useReveal<HTMLDivElement>();
  return (
    <div className="landing" ref={revealRef}>
      <header className="landing-nav">
        <Logo onClick={() => setPage("home")} />
        <nav aria-label="Main">{landingLinks.map(link)}</nav>
        <button type="button" className="icon-btn landing-menu-btn" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} aria-controls="landing-mobile-menu" onClick={() => setMenuOpen(!menuOpen)}>
          <Icon name={menuOpen ? "close" : "menu"} />
        </button>
        {menuOpen && (
          <>
            <button type="button" className="landing-menu-scrim" aria-label="Close menu" onClick={() => setMenuOpen(false)} />
            <nav id="landing-mobile-menu" className="landing-mobile-menu" aria-label="Main">
              {landingLinks.map(link)}
              <Button onClick={() => { setMenuOpen(false); setPage("onboarding"); }}>Begin your journey</Button>
            </nav>
          </>
        )}
        <div className="landing-actions">
          <Button variant="ghost" onClick={() => setPage("dashboard")}>
            Sign in
          </Button>
          <Button onClick={() => setPage("onboarding")}>Begin your journey</Button>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="hero-copy">
            <Kicker>Your quiet corner on a noisy day</Kicker>
            <h1>
              Your past shaped you.
              <br />
              <em>It doesn’t have to define you.</em>
            </h1>
            <p>
              A little space to understand yourself, navigate college life, and become the person
              you want to be.
            </p>
            <div className="hero-actions">
              <Button onClick={() => setPage("onboarding")} icon="arrow">
                Begin your journey
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  document.getElementById("explore")?.scrollIntoView({ behavior: "smooth" })
                }
              >
                Explore Manasika
              </Button>
            </div>
            <div className="trust-row">
              <span>
                <Icon name="lock" />
                Private by design
              </span>
              <span>
                <Icon name="heart" />
                Made for student life
              </span>
            </div>
          </div>
          <div className="hero-visual">
            <div className="hero-orbit orbit-one" />
            <div className="hero-orbit orbit-two" />
            <div className="photo-frame">
              <img
                src="https://images.unsplash.com/photo-1517971129774-8a2b38fa128e?auto=format&fit=crop&w=1000&q=85"
                alt="A student taking a calm moment to write in a journal by a window"
              />
            </div>
            <div className="floating-card float-top">
              <span className="mini-icon">
                <Icon name="spark" />
              </span>
              <p>Today’s reminder</p>
              <b>You don’t have to solve everything today.</b>
            </div>
            <div className="floating-card float-bottom">
              <span className="tiny-orb" />
              <p>One gentle check-in</p>
              <b>How are you, really?</b>
            </div>
            <div className="botanical botanical-a">⌇</div>
            <div className="botanical botanical-b">⌇</div>
          </div>
        </section>
        <section className="intro-strip" id="explore" data-reveal>
          <Kicker>What is Manasika?</Kicker>
          <h2>A thoughtful companion for the days you’re growing through.</h2>
          <p>
            Not a clinic. Not a productivity race. A private, evidence-informed space where your
            inner life and student life can breathe together.
          </p>
        </section>
        <section className="pillars" data-reveal>
          {pillars.map((pillar, i) => (
            <article key={pillar.title} className={`pillar pillar-${i + 1}`}>
              <span>{String(i + 1).padStart(2, "0")}</span>
              <Icon name={pillar.icon} size={29} />
              <h3>{pillar.title}</h3>
              <p>{pillar.text}</p>
              <ul className="pillar-links" aria-label={`${pillar.title} in Manasika`}>
                {pillar.links.map(([page, label]) => (
                  <li key={page}>
                    <a href={hrefFor(page)} onClick={(event) => { event.preventDefault(); setPage(page); }}>
                      {label} <Icon name="arrow" size={14} />
                    </a>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </section>
        <section className="feature-editorial" data-reveal>
          <div>
            <Kicker>Made for your real life</Kicker>
            <h2>
              Care for your mind.
              <br />
              Make college feel lighter.
            </h2>
            <p>
              From exam pressure and uncertain futures to relationships, routines, and rest—find
              support that meets you where you are.
            </p>
            <Button variant="secondary" onClick={() => setPage("dashboard")} icon="arrow">
              Visit your space
            </Button>
          </div>
          <div className="feature-grid">
            {features.map(([page, icon, title, text]) => (
              <button key={page} type="button" onClick={() => setPage(page)}>
                <Icon name={icon} />
                <span>
                  <b>{title}</b>
                  <small>{text}</small>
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
          “A little space for your mind, a little kindness for yourself, and a little hope for
          tomorrow.”
        </p>
        <div className="landing-footer-links"><span>Educational wellness support, not medical care.</span><button onClick={() => setPage("contact")}>Contact Us <Icon name="arrow" size={14} /></button></div>
      </footer>
    </div>
  );
}
