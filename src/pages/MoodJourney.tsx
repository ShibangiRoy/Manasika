import { useFeedback } from "../components/Feedback";
import { useState } from "react";
import { Icon } from "../components/Icon";
import { Button, MoodPicker, PageHeader, Tag } from "../components/ui";
import { emotionTags, moods } from "../data/content";
import { useCurrentTime } from "../lib/dates";
import { type CheckInUpdate, type MoodCheckIn } from "../types";

export function MoodJourney({
  mood,
  setMood,
  checkIns,
  onSave,
}: {
  mood: number | null;
  setMood: (n: number | null) => void;
  checkIns: MoodCheckIn[];
  onSave: (entry: CheckInUpdate) => void;
}) {
  const now = useCurrentTime();
  const [tags, setTags] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);
  const { toast } = useFeedback();
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const monthDate = new Date(now.getFullYear(), now.getMonth(), 1);
  monthDate.setMonth(monthDate.getMonth() + monthOffset);
  const monthLabel = monthDate.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const monthDays = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
  const blankDays = (monthDate.getDay() + 6) % 7;
  const checkInForDay = (day: number) => checkIns.find((item) => item.date === `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
  return (
    <div className="page">
      <PageHeader
        eyebrow="Your emotional weather"
        title="Mood Journey"
        text="Notice how your days feel—without judging, scoring, or diagnosing them."
        action={
          <span className="privacy-pill">
            <Icon name="lock" />
            Private to you
          </span>
        }
      />
      <section className="checkin-card">
        <div className="checkin-head">
          <span className="card-icon">
            <Icon name="mood" />
          </span>
          <div>
            <small>DAILY CHECK-IN</small>
            <h2>How are you feeling today?</h2>
            <p>Take a moment for yourself. Every feeling deserves a little space.</p>
          </div>
        </div>
        <MoodPicker
          selectedMood={mood}
          onSelect={(n) => {
            setMood(n);
            setSaved(false);
          }}
        />
        {mood !== null && (
          <div className="tag-question">
            <h3>Would you like to tell us a little more?</h3>
            <p>Optional · choose any feelings that fit</p>
            <div>
              {emotionTags.map((t) => (
                <Tag
                  key={t}
                  active={tags.includes(t)}
                  onClick={() =>
                    setTags((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))
                  }
                >
                  {t}
                </Tag>
              ))}
            </div>
            <label>
              <span>
                A note for yourself <small>Optional</small>
              </span>
              <textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="What might be contributing to this feeling?" />
            </label>
            <div className="checkin-actions">
              <button className="text-btn" disabled={mood === null} onClick={() => {
                if (mood === null) return;
                onSave({ mood });
                setSaved(true);
                toast({ message: "Mood saved for today." });
              }}>
                Save mood only
              </button>
              <Button disabled={mood === null} onClick={() => {
                if (mood === null) return;
                onSave({ mood, tags, note });
                setSaved(true);
                toast({ message: "Today’s check-in is saved." });
              }}>
                {saved ? "Saved" : "Save today’s check-in"}
              </Button>
              {mood === null && <small className="checkin-hint">Choose how you’re feeling to save.</small>}
            </div>
          </div>
        )}
        {saved && (
          <div className="recommendation-result">
            <Icon name="check" />
            <div>
              <h3>Thank you for checking in with yourself.</h3>
              <p>
                A three-minute grounding pause might feel supportive right now. It’s only a
                suggestion—you know your day best.
              </p>
            </div>
            <Button
              variant="secondary"
              icon="arrow"
              onClick={() =>
                document.querySelector(".peace-page")?.scrollIntoView({ behavior: "smooth" })
              }
            >
              Try grounding
            </Button>
          </div>
        )}
      </section>
      <div className="mood-data-grid">
        <section className="month-card">
          <div className="calendar-head">
            <div>
              <small>YOUR MONTH</small>
              <h2>
                {monthLabel}
              </h2>
            </div>
            <div>
              <button onClick={() => setMonthOffset(monthOffset - 1)}>←</button>
              <button onClick={() => setMonthOffset(monthOffset + 1)}>→</button>
            </div>
          </div>
          <div className="calendar-grid">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <b key={d}>{d}</b>
            ))}
            {Array.from({ length: blankDays }, (_, i) => <span key={`empty-${i}`} />)}
            {Array.from({ length: monthDays }, (_, i) => {
              const day = i + 1;
              const checkIn = checkInForDay(day);
              return (
                <button
                  key={day}
                  className={selectedDay === day ? "selected-day" : ""}
                  onClick={() => setSelectedDay(day)}
                >
                  <i>{day}</i>{checkIn && <em>{moods[checkIn.mood].emoji}</em>}
                </button>
              );
            })}
          </div>
          {selectedDay && (
            <div className="day-detail">
              <span>
                {checkInForDay(selectedDay)
                  ? moods[checkInForDay(selectedDay)!.mood].emoji
                  : "—"}
              </span>
              <div>
                <b>{monthLabel} {selectedDay}</b>
                <small>
                  {checkInForDay(selectedDay)
                    ? "Your saved check-in"
                    : "No check-in saved"}
                </small>
              </div>
              {checkInForDay(selectedDay) && <small>{checkInForDay(selectedDay)!.tags.join(" · ") || "Check-in saved"}</small>}
            </div>
          )}
        </section>
        <aside className="pattern-card">
          <small>GENTLE PATTERNS</small>
          <h2>Your recent week</h2>
          <div className="timeline-chart">
            {Array.from({ length: 7 }, (_, i) => {
              const day = new Date(); day.setHours(0, 0, 0, 0); day.setDate(day.getDate() - 6 + i);
              const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
              const checkIn = checkIns.find((item) => item.date === key);
              return <span key={key}><i style={{ height: `${checkIn ? 20 + (4 - checkIn.mood) * 18 : 6}%` }} /><small>{day.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 1)}</small></span>;
            })}
          </div>
          <h3>{checkIns.length ? `${checkIns.length} check-in${checkIns.length === 1 ? "" : "s"} recorded` : "Your patterns start with a check-in"}</h3>
          <p>
            Your records are self-reported feelings, not a clinical measurement. Patterns are
            invitations to reflect, never conclusions about you.
          </p>
        </aside>
      </div>
    </div>
  );
}
