import { useFeedback } from "../components/Feedback";
import { FocusTimer } from "./FocusTimer";
import { useState } from "react";
import { Icon } from "../components/Icon";
import { Button, PageHeader, Tag } from "../components/ui";
import { useCurrentTime } from "../lib/dates";
import { useSavedState } from "../lib/storage";
import { type IconName, type Page } from "../types";

type Task = { id: string; text: string; done: boolean };

export function StudentLife({ setPage }: { setPage: (page: Page) => void }) {
  const now = useCurrentTime();
  const [tab, setTab] = useState("Academic balance");
  const { toast } = useFeedback();
  const [storedTasks, setTasks] = useSavedState<Task[]>("manasika.student.tasks.v1", [
    { id: "task-notes", text: "Review research notes", done: true },
    { id: "task-interview", text: "Draft two interview answers", done: false },
    { id: "task-lunch", text: "Take a real lunch break", done: false },
  ]);
  // Older saves have no ids; give them stable ones so rows never swap state.
  const tasks = storedTasks.map((task, index) => (task.id ? task : { ...task, id: `task-legacy-${index}-${task.text}` }));
  const [newTask, setNewTask] = useState("");
  const addTask = () => {
    if (newTask.trim()) {
      setTasks([...tasks, { id: crypto.randomUUID(), text: newTask.trim(), done: false }]);
      setNewTask("");
    }
  };
  const removeTask = (task: Task) => {
    const position = tasks.findIndex((item) => item.id === task.id);
    setTasks(tasks.filter((item) => item.id !== task.id));
    toast({ tone: "info", message: `Removed “${task.text}”.`, action: { label: "Undo", onClick: () => setTasks((items) => [...items.slice(0, position), task, ...items.slice(position)]) } });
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
            {tasks.map((t) => (
              <label key={t.id} className={t.done ? "done" : ""}>
                <input
                  type="checkbox"
                  checked={t.done}
                  onChange={() => setTasks(tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
                />
                <span>
                  <Icon name="check" />
                </span>
                <b>{t.text}</b>
                  <button type="button" aria-label={`Remove ${t.text}`} onClick={(event) => { event.preventDefault(); event.stopPropagation(); removeTask(t); }}>
                  <Icon name="trash" />
                </button>
              </label>
            ))}
          </div>
          <div className="add-task">
            <label className="visually-hidden" htmlFor="new-task">Add a task</label>
            <input
              id="new-task"
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addTask()}
              placeholder="Add one manageable step..."
            />
            <Button variant="secondary" onClick={addTask} icon="plus">
              Add
            </Button>
          </div>
          <FocusTimer />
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
