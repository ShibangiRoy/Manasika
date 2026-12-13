import { useFeedback } from "../components/Feedback";
import { useState } from "react";
import { Icon } from "../components/Icon";
import { Button, Kicker, Modal, PageHeader } from "../components/ui";
import { formatLocalDate, useCurrentTime } from "../lib/dates";
import { useSavedState } from "../lib/storage";
import { type ActivityItem, type IconName, type MoodCheckIn, type ReflectionEntry } from "../types";

export function Growth({ checkIns, activity }: { checkIns: MoodCheckIn[]; activity: ActivityItem[] }) {
  const { toast } = useFeedback();
  const now = useCurrentTime();
  const [goalOpen, setGoalOpen] = useState(false);
  const [goals, setGoals] = useSavedState("manasika.growth.goals.v1", [
    { id: "goal-boundary", text: "Pause before saying yes", done: false },
    { id: "goal-rest", text: "End study by 10:30 PM", done: false },
  ]);
  const [reflections] = useSavedState<ReflectionEntry[]>("manasika.reflections.v1", []);
  const [newGoal, setNewGoal] = useState("");
  const weekAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  const weeklyCheckIns = checkIns.filter((item) => new Date(`${item.date}T00:00:00`).getTime() >= weekAgo).length;
  const weeklyReflections = reflections.filter((item) => new Date(item.date).getTime() >= weekAgo).length;
  const weeklyMoments = weeklyCheckIns + weeklyReflections;
  const areasExplored = new Set(activity.filter((item) => item.action === "Opened a section").map((item) => item.area)).size;
  return (
    <div className="page">
      <PageHeader
        eyebrow="Your progress, without pressure"
        title="My Growth Journey"
        text="Small moments of awareness count. This is a record of care—not a scorecard."
        action={
          <Button onClick={() => setGoalOpen(true)} icon="plus">
            Set a new goal
          </Button>
        }
      />
      <section className="growth-hero">
        <div>
          <span className="card-icon">
            <Icon name="growth" />
          </span>
          <Kicker>This week</Kicker>
          <h2>{weeklyMoments ? "You took time to understand yourself." : "Your next small moment can start here."}</h2>
          <p>{weeklyMoments ? `You saved ${weeklyMoments} moment${weeklyMoments === 1 ? "" : "s"} this week. Every one is a moment of care.` : "There is no target to meet. A check-in or reflection will appear here when you choose to save one."}</p>
        </div>
        <div className="growth-ring">
          <span>
            <b>{weeklyMoments}</b>
            <small>
              moments
              <br />
              for you
            </small>
          </span>
        </div>
      </section>
      <div className="stats-grid">
        {[
          ["journal", String(reflections.length), "Reflections written"],
          ["book", String(activity.filter((item) => item.area === "discover").length), "Discover visits"],
          ["mood", String(checkIns.length), "Mood check-ins"],
          ["spark", String(areasExplored), "Sections explored"],
        ].map((x) => (
          <article key={x[2]}>
            <Icon name={x[0] as IconName} />
            <b>{x[1]}</b>
            <span>{x[2]}</span>
          </article>
        ))}
      </div>
      <div className="growth-columns">
        <section>
          <div className="section-heading">
            <div>
              <Kicker>In progress</Kicker>
              <h2>Personal goals</h2>
            </div>
          </div>
          <div className="goal-list">
            {goals.map((goal) => (
              <article key={goal.id} className={goal.done ? "completed" : ""}>
                <button aria-label={goal.done ? "Mark goal in progress" : "Complete goal"} aria-pressed={goal.done} onClick={() => setGoals((items) => items.map((item) => item.id === goal.id ? { ...item, done: !item.done } : item))}>
                  <Icon name="check" />
                </button>
                <div>
                  <h3>{goal.text}</h3>
                  <p>{goal.done ? "Completed · choose your next gentle step" : "In progress · take it at your own pace"}</p>
                  <span>
                    <i style={{ width: goal.done ? "100%" : "0%" }} />
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
        <section>
          <div className="section-heading">
            <div>
              <Kicker>Recent moments</Kicker>
              <h2>Milestones</h2>
            </div>
          </div>
          <div className="milestone-list">
            {activity.slice(0, 3).map((item) => <article key={item.id}>
              <span>
                <Icon name="leaf" />
              </span>
              <div>
                <small>{formatLocalDate(item.date, { dateStyle: "medium", timeStyle: "short" })}</small>
                <h3>{item.action}</h3>
                <p>{item.area} · recorded on this device</p>
              </div>
            </article>)}
            {activity.length === 0 && <p>Your saved moments will appear here.</p>}
          </div>
        </section>
      </div>
      {goalOpen && (
        <Modal title="A small goal for yourself" close={() => setGoalOpen(false)}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!newGoal.trim()) return;
              setGoals((items) => [...items, { id: crypto.randomUUID(), text: newGoal.trim(), done: false }]);
              setGoalOpen(false);
              setNewGoal("");
              toast({ message: "Goal added. Small steps count." });
            }}
          >
            <p>Choose something gentle, specific, and within your control.</p>
            <label className="field">
              <span>My goal</span>
              <input
                value={newGoal}
                onChange={(e) => setNewGoal(e.target.value)}
                placeholder="For example: Take lunch away from my desk"
              />
            </label>
            <div className="modal-actions">
              <Button variant="ghost" onClick={() => setGoalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!newGoal.trim()}>
                Save goal
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
