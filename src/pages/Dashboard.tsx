import { useState } from "react";
import { Icon } from "../components/Icon";
import { Button, Kicker, MoodPicker, PageHeader } from "../components/ui";
import { articles } from "../data/articles";
import { zodiacFromBirthDate, zodiacInfo, type ZodiacSign, zodiacSigns } from "../data/zodiac";
import { localeFor, useT } from "../lib/i18n";
import { usePreferences } from "../lib/preferences";
import { navigate } from "../lib/router";
import { READING_PROGRESS_KEY, type ReadingProgress } from "./Discover";
import { localDateKey, useCurrentTime } from "../lib/dates";
import { readSavedValue, useSavedState } from "../lib/storage";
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
  const t = useT();
  const now = useCurrentTime();
  const [reflections] = useSavedState<ReflectionEntry[]>("manasika.reflections.v1", []);
  const [birthDate] = useSavedState("manasika.cosmic.birthdate.v1", "");
  // Read-only: storing a default here would overwrite the sign Cosmic Corner relies on.
  const storedSign = readSavedValue<string | null>("manasika.cosmic.sign.v1", null);
  const chosenSign = zodiacSigns.includes(storedSign as ZodiacSign) ? (storedSign as ZodiacSign) : null;
  const [progress] = useSavedState<ReadingProgress>(READING_PROGRESS_KEY, {});
  const [saved, setSaved] = useState(false);
  const lowMood = mood !== null && mood >= 3;
  // The sign comes from the birth date (or the sign chosen in the atlas); no made-up default.
  const cosmicSign = zodiacFromBirthDate(birthDate) ?? chosenSign;
  const { cosmicEnabled, language } = usePreferences();
  const locale = localeFor(language);
  const showCosmic = cosmicEnabled && !profile.dislikes.includes("Astrology");
  const avoidBreathing = profile.dislikes.includes("Breathing exercises");
  const kindChoice = profile.likes.includes("Art") ? "creative" : profile.likes.includes("Music") ? "music" : profile.likes.includes("Writing") ? "reflective" : profile.likes.includes("Nature") || profile.likes.includes("Movement") ? "outside" : "gentle";
  const learning = nextArticle(progress, profile);
  const firstStep = lowMood
    ? { page: "peace" as Page, icon: "leaf" as const, minutes: 3, title: "Take one small pause", text: avoidBreathing ? "A short 5-4-3-2-1 grounding pause can make this moment feel more manageable." : "A short grounding pause can help make this moment feel more manageable.", action: "Begin" }
    : kindChoice === "creative" ? { page: "creative" as Page, icon: "palette" as const, minutes: 5, title: "Make a tiny thing", text: "A low-pressure art prompt, just for you.", action: "Open Creative Space" }
    : kindChoice === "music" ? { page: "creative" as Page, icon: "play" as const, minutes: 5, title: "Hum a little idea", text: "Write a few lines or record a melody for yourself.", action: "Open My Music" }
    : kindChoice === "outside" ? { page: "peace" as Page, icon: "leaf" as const, minutes: 10, title: "Take a mindful walk", text: "Ten minutes outside, noticing what you can see and hear.", action: "Get a guide" }
    : { page: "peace" as Page, icon: "leaf" as const, minutes: 3, title: avoidBreathing ? "A grounding pause" : "Let your shoulders drop", text: avoidBreathing ? "A quick 5-4-3-2-1 grounding exercise — no breathwork." : "A short grounding pause for the space between classes.", action: "Begin exercise" };
  return (
    <div className="page dashboard-page">
      <PageHeader
        eyebrow={`${now.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })} · ${now.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit", timeZoneName: "short" })}`}
        title={profile.name ? t("Welcome back, {name}.", { name: profile.name }) : t("Welcome to your space.")}
        text={t(lowMood ? "Let’s make today a little gentler, one small step at a time." : mood !== null ? "You checked in today. Keep what feels good close, and take the next moment as it comes." : "How are you feeling today? There is no right answer.")}
        action={
          <span className="privacy-pill" title={t("Your check-ins and reflections are stored privately.")}>
            <Icon name="lock" />
            {t("Your space is private")}
          </span>
        }
      />
      <section className="mood-hero-card">
        <div className="mood-card-copy">
          <span className="card-icon">
            <Icon name="mood" />
          </span>
          <h2>{t("Take a moment for yourself.")}</h2>
              <p>{t(lowMood ? "A difficult feeling deserves care, not pressure. You do not have to solve the whole day." : "Every feeling deserves a little space.")}</p>
          {saved && (
            <div className="success-note">
              <Icon name="check" /> {t("Thank you for checking in with yourself.")}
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
            {t(saved ? "Add emotions or edit check-in" : "View your mood journey")}{" "}
            <Icon name="arrow" size={15} />
          </button>
        </div>
      </section>
      <div className="dashboard-grid">
        <section className="dash-main">
          <div className="section-heading">
            <div>
              <Kicker>{t("For your day")}</Kicker>
              <h2>{t("A few gentle next steps")}</h2>
            </div>
            <button onClick={() => setPage("discover")}>{t("See all")}</button>
          </div>
          <div className="recommend-grid">
            <button className="recommend-card peach" onClick={() => setPage(firstStep.page)}>
              <span className="card-icon">
                <Icon name={firstStep.icon} />
              </span>
              <span className="duration">
                <Icon name="clock" /> {t("{count} min", { count: firstStep.minutes })}
              </span>
              <h3>{t(firstStep.title)}</h3>
              <p>{t(firstStep.text)}</p>
              <span className="card-link">
                {t(firstStep.action)} <Icon name="arrow" />
              </span>
            </button>
            <button className="recommend-card sage" onClick={() => setPage("reflection")}>
              <span className="card-icon">
                <Icon name="journal" />
              </span>
              <span className="duration">
                <Icon name="clock" /> {t("{count} min", { count: 5 })}
              </span>
              <h3>{t(lowMood ? "Name what you need" : "Today’s reflection")}</h3>
              <p>{t(lowMood ? "What is one kind thing you can offer yourself in the next ten minutes?" : "What is one thing you need less of today?")}</p>
              <span className="card-link">
                {t("Start writing")} <Icon name="arrow" />
              </span>
            </button>
            <button className="recommend-card lavender" onClick={() => navigate("discover", { search: `?topic=${learning.article.id}` })}>
              <span className="card-icon">
                <Icon name="book" />
              </span>
              <span className="duration">
                <Icon name="clock" /> {t("{count} min", { count: learning.article.minutes })}
              </span>
              <h3>{t(learning.started ? "Continue learning" : "Something to explore")}</h3>
              <p>{learning.article.title} · {t("{read} of {total} read", { read: learning.readCount, total: articles.length })}</p>
              <span className="progress-line" aria-hidden="true">
                <i style={{ width: `${Math.max(6, Math.round((learning.readCount / articles.length) * 100))}%` }} />
              </span>
              <span className="card-link">
                {t(learning.started ? "Continue reading" : "Start reading")} <Icon name="arrow" />
              </span>
            </button>
          </div>
          <div className="section-heading">
            <div>
              <Kicker>{t("Student life")}</Kicker>
              <h2>{t("One thing at a time")}</h2>
            </div>
          </div>
          <div className="student-banner">
            <div>
              <span>{t("THIS WEEK")}</span>
              <h3>{t("Your placement prep, without the panic.")}</h3>
              <p>{t("Break one big worry into three small, manageable steps.")}</p>
              <Button variant="secondary" onClick={() => setPage("student")} icon="arrow">
                {t("Open student companion")}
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
          {showCosmic && (
            <button className="cosmic-widget" onClick={() => setPage("cosmic")}>
              <span className="stars">✦ · ˚ ✧</span>
              <small>{t("TODAY’S COSMIC MESSAGE")}</small>
              {cosmicSign ? (
                <>
                  <div className="zodiac">{zodiacInfo[cosmicSign].symbol}</div>
                  <h3>{zodiacInfo[cosmicSign].messages[Math.floor(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 86_400_000) % 3]}</h3>
                  <p>{t("For {sign} · reflective and just for fun.", { sign: cosmicSign })}</p>
                </>
              ) : (
                <>
                  <div className="zodiac">✧</div>
                  <h3>{t("Add your birth date to see a daily note for your sign.")}</h3>
                  <p>{t("Optional, and just for fun.")}</p>
                </>
              )}
              <span>
                {t(cosmicSign ? "Explore Cosmic Corner" : "Set up in Cosmic Corner")} <Icon name="arrow" />
              </span>
            </button>
          )}
          <button className="ai-widget" onClick={() => setPage("companion")}>
            <span className="ai-orb">
              <Icon name="spark" />
            </span>
            <div>
              <small>{t("MANASIKA COMPANION")}</small>
              <h3>{t("Want to talk it through?")}</h3>
              <p>{t("A thoughtful space to organize what’s on your mind.")}</p>
              <span>
                {t("Start a conversation")} <Icon name="arrow" />
              </span>
            </div>
          </button>
          <button className="growth-widget" onClick={() => setPage("growth")}>
            <div>
              <small>{t("YOUR GROWTH")}</small>
              <h3>{t("{count} small moments this week", { count: checkIns.filter((item) => new Date(`${item.date}T00:00:00`).getTime() >= now.getTime() - 7 * 24 * 60 * 60 * 1000).length + reflections.filter((item) => new Date(item.date).getTime() >= now.getTime() - 7 * 24 * 60 * 60 * 1000).length })}</h3>
            </div>
            <div className="week-dots">
              {Array.from({ length: 7 }, (_, i) => {
                const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i);
                const dayKey = localDateKey(day);
                const active = checkIns.some((item) => item.date === dayKey) || reflections.some((item) => (item.localDay || (Number.isNaN(new Date(item.date).getTime()) ? "" : localDateKey(new Date(item.date)))) === dayKey);
                return <span key={dayKey} className={active ? "filled" : ""} title={day.toLocaleDateString(locale, { weekday: "long", month: "short", day: "numeric" })}>{day.toLocaleDateString(locale, { weekday: "short" }).slice(0, 1)}</span>;
              })}
            </div>
            <p>{t("Your check-ins and reflections shape this private view. No streaks or scores.")}</p>
          </button>
        </aside>
      </div>
    </div>
  );
}

/** The article to suggest: the most recently opened unread one, else one matching the user's goals. */
function nextArticle(progress: ReadingProgress, profile: UserProfile) {
  const readCount = articles.filter((article) => progress[article.id]?.readAt).length;
  const started = articles
    .filter((article) => progress[article.id] && !progress[article.id].readAt)
    .sort((a, b) => (progress[b.id].openedAt ?? "").localeCompare(progress[a.id].openedAt ?? ""))[0];
  if (started) return { article: started, started: true, readCount };
  const goals = profile.supportGoals.join(" ").toLowerCase();
  const unread = articles.filter((article) => !progress[article.id]?.readAt);
  const relevant = unread.find((article) => article.tags.some((tag) => goals.includes(tag))) ?? unread[0] ?? articles[0];
  return { article: relevant, started: false, readCount };
}
