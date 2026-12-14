import { useFeedback } from "../components/Feedback";
import { useState } from "react";
import { Icon } from "../components/Icon";
import { Button, MoodPicker, PageHeader } from "../components/ui";
import { formatLocalDate, localDateKey, todayKey, useCurrentTime } from "../lib/dates";
import { useSavedState } from "../lib/storage";
import { type MoodCheckIn, type Page, type ReflectionEntry } from "../types";

export function Reflection({ onActivity, checkIns, setPage }: { onActivity: () => void; checkIns: MoodCheckIn[]; setPage: (page: Page) => void }) {
  const now = useCurrentTime();
  const [entry, setEntry] = useState("");
  const [title, setTitle] = useState("");
  const [promptIndex, setPromptIndex] = useState(0);
  const reflectionPrompts = [
    "What are you carrying today that you don’t need to carry alone?",
    "What made you feel a little more like yourself today?",
    "What is one kind thing you can offer yourself next?",
    "What would you like to remember from this moment?",
  ];
  const [selectedMood, setSelectedMood] = useState<number | null>(null);
  const [savedEntries, setSavedEntries] = useSavedState<ReflectionEntry[]>("manasika.reflections.v1", []);
  const [saved, setSaved] = useState(false);
  const { toast } = useFeedback();
  const year = now.getFullYear();
  const month = now.getMonth();
  const monthLabel = now.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const reflectionDays = new Set(savedEntries.map((item) => item.localDay || (Number.isNaN(new Date(item.date).getTime()) ? "" : localDateKey(new Date(item.date)))).filter(Boolean));
  const checkedMoodDays = new Set(checkIns.map((item) => item.date));
  const save = () => {
    if (!entry.trim()) return;
    setSavedEntries([
      { id: Date.now(), date: new Date().toISOString(), localDay: todayKey(), mood: selectedMood, title: title.trim() || `Reflection · ${formatLocalDate(new Date())}`, text: entry },
      ...savedEntries,
    ]);
    onActivity();
    setSaved(true);
    setEntry("");
    setTitle("");
    toast({ message: "Reflection saved. Thank you for taking this moment." });
  };
  const remove = (entry: ReflectionEntry) => {
    const position = savedEntries.findIndex((item) => item.id === entry.id);
    setSavedEntries((items) => items.filter((item) => item.id !== entry.id));
    toast({
      tone: "info",
      message: `Deleted “${entry.title}”.`,
      action: { label: "Undo", onClick: () => setSavedEntries((items) => (items.some((item) => item.id === entry.id) ? items : [...items.slice(0, position), entry, ...items.slice(position)])) },
    });
  };
  return (
    <div className="page">
      <PageHeader
        eyebrow="Private reflection room"
        title="A space to understand yourself."
        text="No audience. No streak to protect. Just a quieter place to hear your own thoughts."
        action={
          <span className="privacy-pill">
            <Icon name="lock" />
            Only you can see this
          </span>
        }
      />
      <div className="reflection-layout">
        <section className="journal-card">
          <div className="prompt-strip">
            <span>
              <Icon name="spark" />
            </span>
            <div>
              <small>TODAY’S PROMPT</small>
              <h2>{reflectionPrompts[promptIndex]}</h2>
            </div>
            <button onClick={() => setPromptIndex((index) => (index + 1) % reflectionPrompts.length)}>New prompt</button>
          </div>
          <label className="journal-editor">
            <span>{now.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Give this moment a title..." />
            <textarea
              value={entry}
              onChange={(e) => {
                setEntry(e.target.value);
                setSaved(false);
              }}
              placeholder="Start wherever you are. There is no right way to write..."
            />
          </label>
          <div className="journal-footer">
            <div>
              <span>How did this day feel?</span>
              <MoodPicker compact selectedMood={selectedMood} onSelect={setSelectedMood} />
            </div>
            <div>
              {saved && (
                <span className="saved">
                  <Icon name="check" /> Saved privately
                </span>
              )}
              <Button onClick={save} disabled={!entry.trim()}>
                Save entry
              </Button>
            </div>
          </div>
        </section>
        <aside className="entry-side">
          <div className="mini-calendar">
            <div>
              <h3>{monthLabel}</h3>
              <button onClick={() => setPage("mood")}>View mood</button>
            </div>
            <div className="calendar-mini-grid">
              {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                <b key={i}>{d}</b>
              ))}
              {Array.from({ length: firstWeekday }, (_, i) => <span key={`blank-${i}`} />)}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const day = i + 1;
                const dateKey = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                const hasMood = checkedMoodDays.has(dateKey);
                const hasReflection = reflectionDays.has(dateKey);
                return (
                <span
                  key={day}
                  className={hasMood ? `dot-tone-${checkIns.find((item) => item.date === dateKey)!.mood}` : hasReflection ? "dot-tone-1" : ""}
                >
                  {day}
                </span>
                );
              })}
            </div>
          </div>
          <div className="previous-entries">
            <div>
              <h3>Previous entries</h3>
              <span>{savedEntries.length} entries</span>
            </div>
            {savedEntries.map((e) => (
              <article key={e.id}>
                <small>{formatLocalDate(e.date, { dateStyle: "medium", timeStyle: "short" })}</small>
                <h4>{e.title}</h4>
                <p>{e.text}</p>
                <div>
                  <button onClick={() => { setEntry(e.text); setTitle(e.title); setSaved(false); }}>
                    <Icon name="edit" /> Edit
                  </button>
                  <button type="button" onClick={() => remove(e)}>
                    <Icon name="trash" /> Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
