import { Icon } from "../components/Icon";
import { Button, Kicker, Logo } from "../components/ui";
import { type IconName, type Page } from "../types";

export function Landing({ setPage }: { setPage: (p: Page) => void }) {
  return (
    <div className="landing">
      <header className="landing-nav">
        <Logo onClick={() => setPage("home")} />
        <nav>
          <button onClick={() => setPage("discover")}>Discover</button>
          <button onClick={() => setPage("peace")}>Peace Corner</button>
          <button onClick={() => setPage("student")}>Student Life</button>
          <button onClick={() => setPage("cosmic")}>Cosmic Corner</button>
          <button onClick={() => setPage("contact")}>Contact Us</button>
        </nav>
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
        <section className="intro-strip" id="explore">
          <Kicker>What is Manasika?</Kicker>
          <h2>A thoughtful companion for the days you’re growing through.</h2>
          <p>
            Not a clinic. Not a productivity race. A private, evidence-informed space where your
            inner life and student life can breathe together.
          </p>
        </section>
        <section className="pillars">
          {[
            [
              "01",
              "Understand",
              "Make sense of emotions and patterns through accessible psychology.",
            ],
            [
              "02",
              "Reflect",
              "Pause, write, and listen to yourself without pressure or judgement.",
            ],
            [
              "03",
              "Grow",
              "Turn small insights into boundaries, habits, and a future that feels yours.",
            ],
          ].map((p, i) => (
            <article key={p[1]} className={`pillar pillar-${i + 1}`}>
              <span>{p[0]}</span>
              <Icon name={i === 0 ? "book" : i === 1 ? "journal" : "growth"} size={29} />
              <h3>{p[1]}</h3>
              <p>{p[2]}</p>
            </article>
          ))}
        </section>
        <section className="feature-editorial">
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
            {[
              ["mood", "Mood Journey", "Notice patterns without scores or labels."],
              ["leaf", "Peace Corner", "Breathing, grounding and gentle rest."],
              ["student", "Student Life", "Practical help for study and future stress."],
              ["moon", "Cosmic Corner", "Playful, positive self-discovery."],
            ].map((f) => (
              <button
                key={f[1]}
                onClick={() =>
                  setPage(
                    f[0] === "mood"
                      ? "mood"
                      : f[0] === "leaf"
                        ? "peace"
                        : f[0] === "student"
                          ? "student"
                          : "cosmic",
                  )
                }
              >
                <Icon name={f[0] as IconName} />
                <span>
                  <b>{f[1]}</b>
                  <small>{f[2]}</small>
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
