import { useState } from "react";
import { Icon } from "../components/Icon";
import { Button, PageHeader, Tag } from "../components/ui";
import { useCurrentTime } from "../lib/dates";
import { useSavedState } from "../lib/storage";
import { type IconName, type Page } from "../types";

export function StudentLife({ setPage }: { setPage: (page: Page) => void }) {
  const now = useCurrentTime();
  const [tab, setTab] = useState("Academic balance");
  const [tasks, setTasks] = useSavedState("manasika.student.tasks.v1", [
    { text: "Review research notes", done: true },
    { text: "Draft two interview answers", done: false },
    { text: "Take a real lunch break", done: false },
  ]);
  const [newTask, setNewTask] = useState("");
  const addTask = () => {
    if (newTask.trim()) {
      setTasks((items) => [...items, { text: newTask.trim(), done: false }]);
      setNewTask("");
    }
  };
  return (
    <div className="page">
      <PageHeader
        eyebrow="Practical support for student life"
        title="Make the next step feel smaller."
        text="Simple tools for study, future worries, relationships, and a routine that still has room for you."
      />
      <div className="student-tabs">
        {["Academic balance", "Career & future", "Personal life", "Daily balance"].map((t) => (
          <Tag key={t} active={tab === t} onClick={() => setTab(t)}>
            {t}
          </Tag>
        ))}
      </div>
      <div className="student-layout">
        <section className="planner">
          <div className="planner-head">
            <div>
              <small>YOUR GENTLE PLAN</small>
              <h2>{now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}, one thing at a time</h2>
            </div>
            <span>
              {tasks.filter((t) => t.done).length}/{tasks.length} complete
            </span>
          </div>
          <div className="task-list">
            {tasks.map((t, i) => (
              <label key={i} className={t.done ? "done" : ""}>
                <input
                  type="checkbox"
                  checked={t.done}
                  onChange={() => setTasks((items) => items.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))}
                />
                <span>
                  <Icon name="check" />
                </span>
                <b>{t.text}</b>
                  <button type="button" aria-label={`Remove ${t.text}`} onClick={(event) => { event.preventDefault(); event.stopPropagation(); setTasks((items) => items.filter((_, j) => j !== i)); }}>
                  <Icon name="trash" />
                </button>
              </label>
            ))}
          </div>
          <div className="add-task">
            <input
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addTask()}
              placeholder="Add one manageable step..."
            />
            <Button variant="secondary" onClick={addTask} icon="plus">
              Add
            </Button>
          </div>
          <div className="break-reminder">
            <Icon name="leaf" />
            <div>
              <b>Study-break reminder</b>
              <p>After 45 minutes, take 10 minutes away from the screen.</p>
            </div>
            <label className="switch">
              <input type="checkbox" defaultChecked />
              <span />
            </label>
          </div>
        </section>
        <aside className="challenge-panel">
          <small>{tab.toUpperCase()}</small>
          <h2>
            {tab === "Career & future"
              ? "Your pace is still progress."
              : tab === "Personal life"
                ? "Care and boundaries can coexist."
                : tab === "Daily balance"
                  ? "A routine should support you."
                  : "Study without disappearing into it."}
          </h2>
          <p>
            {tab === "Academic balance"
              ? "Try a plan that makes room for energy, meals, and uncertainty—not just output."
              : "Choose a short exercise designed for the part of student life that feels heavy today."}
          </p>
          <div className="resource-list">
            {[
              ["spark", "Untangle a big worry", "5 min exercise", "companion"],
              ["journal", "Write a calmer plan", "Reflection prompt", "reflection"],
              ["heart", "Confidence before comparison", "4 min read", "discover"],
            ].map((x) => (
              <button key={x[1]} onClick={() => setPage(x[3] as Page)}>
                <Icon name={x[0] as IconName} />
                <span>
                  <b>{x[1]}</b>
                  <small>{x[2]}</small>
                </span>
                <Icon name="arrow" />
              </button>
            ))}
          </div>
          <Button onClick={() => setPage("growth")} icon="plus">
            Set a personal goal
          </Button>
        </aside>
      </div>
    </div>
  );
}
