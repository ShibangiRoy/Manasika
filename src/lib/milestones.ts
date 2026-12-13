import { type ReadingProgress } from "../pages/Discover";
import { type ActivityItem, type IconName, type MoodCheckIn, type ReflectionEntry } from "../types";

export type Goal = { id: string; text: string; done: boolean; completedAt?: string };
export type Milestone = { id: string; date: string; title: string; text: string; icon: IconName };

/** Longest run of consecutive days with a check-in, and the day it ended. */
function longestStreak(checkIns: MoodCheckIn[]) {
  const days = [...new Set(checkIns.map((item) => item.date))].sort();
  let best = { length: 0, end: "" };
  let run = 0;
  let previous: number | null = null;
  for (const day of days) {
    const time = new Date(`${day}T00:00:00`).getTime();
    run = previous !== null && time - previous === 86_400_000 ? run + 1 : 1;
    if (run > best.length) best = { length: run, end: day };
    previous = time;
  }
  return best;
}

/** Meaningful moments for My Growth — never navigation clicks. Newest first. */
export function buildMilestones({ checkIns, reflections, goals, progress, activity }: {
  checkIns: MoodCheckIn[];
  reflections: ReflectionEntry[];
  goals: Goal[];
  progress: ReadingProgress;
  activity: ActivityItem[];
}): Milestone[] {
  const items: Milestone[] = [];
  const sortedCheckIns = [...checkIns].sort((a, b) => a.date.localeCompare(b.date));
  if (sortedCheckIns[0]) items.push({ id: "first-checkin", date: `${sortedCheckIns[0].date}T12:00:00`, title: "Your first check-in", text: "You took a moment to notice how you felt.", icon: "mood" });
  const streak = longestStreak(checkIns);
  if (streak.length >= 3) items.push({ id: "streak", date: `${streak.end}T12:00:00`, title: `${streak.length} days of checking in`, text: "A steady habit of noticing yourself.", icon: "growth" });
  const sortedReflections = [...reflections].sort((a, b) => a.date.localeCompare(b.date));
  if (sortedReflections[0]) items.push({ id: "first-reflection", date: sortedReflections[0].date, title: "Your first reflection", text: "You put your thoughts into words.", icon: "journal" });
  if (reflections.length >= 10) items.push({ id: "ten-reflections", date: sortedReflections[9].date, title: "Ten reflections written", text: "Your journal is becoming a place to return to.", icon: "journal" });
  for (const goal of goals) {
    if (goal.done && goal.completedAt) items.push({ id: `goal-${goal.id}`, date: goal.completedAt, title: "Goal completed", text: goal.text, icon: "check" });
  }
  const read = Object.values(progress).filter((item) => item.readAt).map((item) => item.readAt as string).sort();
  if (read[0]) items.push({ id: "first-article", date: read[0], title: "First article read", text: "Learning about yourself, one idea at a time.", icon: "book" });
  if (read.length >= 5) items.push({ id: "five-articles", date: read[4], title: "Five articles read", text: "You’re building a vocabulary for how you feel.", icon: "book" });
  const onboarding = activity.find((item) => item.action === "Completed preferences");
  if (onboarding) items.push({ id: "onboarding", date: onboarding.date, title: "Made this space yours", text: "You shared what helps and what doesn’t.", icon: "spark" });
  return items.sort((a, b) => b.date.localeCompare(a.date));
}
