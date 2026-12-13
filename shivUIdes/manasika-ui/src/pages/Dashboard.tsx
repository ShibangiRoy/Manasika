import { useState } from "react";
import { Icon } from "../components/Icon";
import { Button, Kicker, MoodPicker, PageHeader } from "../components/ui";
import { zodiacInfo, type ZodiacSign } from "../data/zodiac";
import { localDateKey, useCurrentTime } from "../lib/dates";
import { useSavedState } from "../lib/storage";
import { type MoodCheckIn, type Page, type ReflectionEntry, type UserProfile } from "../types";

export function Dashboard({
  setPage,
  mood,
  setMood,
  profile,
  checkIns,
}: {
  setPage: (p: Page) => void;
  mood: number | null;
  setMood: (n: number) => void;
  profile: UserProfile;
  checkIns: MoodCheckIn[];
}) {
  const now = useCurrentTime();
  const [reflections] = useSavedState<ReflectionEntry[]>("manasika.reflections.v1", []);
  const [cosmicSign] = useSavedState<ZodiacSign>("manasika.cosmic.sign.v1", "Libra");
  const [saved, setSaved] = useState(false);
  const lowMood = mood !== null && mood >= 3;
  const kindChoice = profile.likes.includes("Art") ? "creative" : profile.likes.includes("Writing") ? "reflective" : "gentle";
  return (
    <div className="page dashboard-page">
      <PageHeader
        eyebrow={`${now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })} · ${now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", timeZoneName: "short" })}`}
        title={`Welcome${profile.name ? ` back, ${profile.name}` : " to your space"}.`}
        text={lowMood ? "Let’s make today a little gentler, one small step at a time." : mood !== null ? "You checked in today. Keep what feels good close, and take the next moment as it comes." : "How are you feeling today? There is no right answer."}
        action={
          <button className="privacy-pill">
            <Icon name="lock" />
            Your space is private
          </button>
        }
      />
      <section className="mood-hero-card">
        <div className="mood-card-copy">
          <span className="card-icon">
            <Icon name="mood" />
          </span>
          <h2>Take a moment for yourself.</h2>
              <p>{lowMood ? "A difficult feeling deserves care, not pressure. You do not have to solve the whole day." : "Every feeling deserves a little space."}</p>
          {saved && (
            <div className="success-note">
              <Icon name="check" /> Thank you for checking in with yourself.
            </div>
          )}
        </div>
        <div>
          <MoodPicker
            selectedMood={mood}
            onSelect={(n) => {
              setMood(n);
              setSaved(true);
            }}
            compact
          />
          <button className="small-link" onClick={() => setPage("mood")}>
            {saved ? "Add emotions or edit check-in" : "View your mood journey"}{" "}
            <Icon name="arrow" size={15} />
          </button>
        </div>
      </section>
      <div className="dashboard-grid">
        <section className="dash-main">
          <div className="section-heading">
            <div>
              <Kicker>For your day</Kicker>
              <h2>A few gentle next steps</h2>
            </div>
            <button onClick={() => setPage("discover")}>See all</button>
          </div>
          <div className="recommend-grid">
            <button className="recommend-card peach" onClick={() => setPage("peace")}>
              <span className="card-icon">
                <Icon name="leaf" />
              </span>
              <span className="duration">
                <Icon name="clock" /> 3 min
              </span>
              <h3>{lowMood ? "Take one small pause" : kindChoice === "creative" ? "Make a tiny thing" : "Let your shoulders drop"}</h3>
              <p>{lowMood ? "A short grounding pause can help make this moment feel more manageable." : kindChoice === "creative" ? "A low-pressure creative prompt, just for you." : "A short grounding pause for the space between classes."}</p>
              <span className="card-link">
                Begin exercise <Icon name="arrow" />
              </span>
            </button>
            <button className="recommend-card sage" onClick={() => setPage("reflection")}>
              <span className="card-icon">
                <Icon name="journal" />
              </span>
              <span className="duration">
                <Icon name="clock" /> 5 min
              </span>
              <h3>{lowMood ? "Name what you need" : "Today’s reflection"}</h3>
              <p>{lowMood ? "What is one kind thing you can offer yourself in the next ten minutes?" : "What is one thing you need less of today?"}</p>
              <span className="card-link">
                Start writing <Icon name="arrow" />
              </span>
            </button>
            <button className="recommend-card lavender" onClick={() => setPage("discover")}>
              <span className="card-icon">
                <Icon name="book" />
              </span>
              <span className="duration">
                <Icon name="clock" /> 7 min
              </span>
              <h3>Continue learning</h3>
              <p>Emotional Boundaries · 60% complete</p>
              <span className="progress-line">
                <i />
              </span>
              <span className="card-link">
                Continue <Icon name="arrow" />
              </span>
            </button>
          </div>
          <div className="section-heading">
            <div>
              <Kicker>Student life</Kicker>
              <h2>One thing at a time</h2>
            </div>
          </div>
          <div className="student-banner">
            <div>
              <span>THIS WEEK</span>
              <h3>Your placement prep, without the panic.</h3>
              <p>Break one big worry into three small, manageable steps.</p>
              <Button variant="secondary" onClick={() => setPage("student")} icon="arrow">
                Open student companion
              </Button>
            </div>
            <div className="stack-illustration">
              <span />
              <span />
              <span />
              <Icon name="student" size={44} />
            </div>
          </div>
        </section>
        <aside className="dash-side">
          <button className="cosmic-widget" onClick={() => setPage("cosmic")}>
            <span className="stars">✦ · ˚ ✧</span>
            <small>TODAY’S COSMIC MESSAGE</small>
            <div className="zodiac">{zodiacInfo[cosmicSign].symbol}</div>
            <h3>{zodiacInfo[cosmicSign].messages[Math.floor(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 86_400_000) % 3]}</h3>
            <p>For {cosmicSign} · reflective and just for fun.</p>
            <span>
              Explore Cosmic Corner <Icon name="arrow" />
            </span>
          </button>
          <button className="ai-widget" onClick={() => setPage("companion")}>
            <span className="ai-orb">
              <Icon name="spark" />
            </span>
            <div>
              <small>MANASIKA COMPANION</small>
              <h3>Want to talk it through?</h3>
              <p>A thoughtful space to organize what’s on your mind.</p>
              <span>
                Start a conversation <Icon name="arrow" />
              </span>
            </div>
          </button>
          <button className="growth-widget" onClick={() => setPage("growth")}>
            <div>
              <small>YOUR GROWTH</small>
              <h3>{checkIns.filter((item) => new Date(`${item.date}T00:00:00`).getTime() >= now.getTime() - 7 * 24 * 60 * 60 * 1000).length + reflections.filter((item) => new Date(item.date).getTime() >= now.getTime() - 7 * 24 * 60 * 60 * 1000).length} small moments this week</h3>
            </div>
            <div className="week-dots">
              {Array.from({ length: 7 }, (_, i) => {
                const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i);
                const dayKey = localDateKey(day);
                const active = checkIns.some((item) => item.date === dayKey) || reflections.some((item) => (item.localDay || (Number.isNaN(new Date(item.date).getTime()) ? "" : localDateKey(new Date(item.date)))) === dayKey);
                return <span key={dayKey} className={active ? "filled" : ""} title={day.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}>{day.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 1)}</span>;
              })}
            </div>
            <p>Your check-ins and reflections shape this private view. No streaks or scores.</p>
          </button>
        </aside>
      </div>
    </div>
  );
}
