import { type IconName, type Page } from "../types";

export const navItems: { id: Page; label: string; icon: IconName }[] = [
  { id: "dashboard", label: "My Space", icon: "home" },
  { id: "discover", label: "Discover", icon: "book" },
  { id: "reflection", label: "Reflection", icon: "journal" },
  { id: "mood", label: "Mood Journey", icon: "mood" },
  { id: "scenario", label: "Scenarios", icon: "spark" },
  { id: "peace", label: "Peace Corner", icon: "leaf" },
  { id: "student", label: "Student Life", icon: "student" },
  { id: "creative", label: "Creative Space", icon: "palette" },
  { id: "cosmic", label: "Cosmic Corner", icon: "moon" },
  { id: "growth", label: "My Growth", icon: "growth" },
  { id: "companion", label: "AI Companion", icon: "chat" },
  { id: "support", label: "Find Support", icon: "heart" },
  { id: "community", label: "Community", icon: "users" },
];

export const moods = [
  { emoji: "😄", label: "Amazing", tone: "amazing" },
  { emoji: "🙂", label: "Good", tone: "good" },
  { emoji: "😐", label: "Okay", tone: "okay" },
  { emoji: "😔", label: "Low", tone: "low" },
  { emoji: "😢", label: "Difficult", tone: "difficult" },
];

export const emotionTags = [
  "Happy",
  "Anxious",
  "Excited",
  "Stressed",
  "Lonely",
  "Motivated",
  "Overwhelmed",
  "Peaceful",
  "Confused",
  "Grateful",
  "Tired",
  "Hopeful",
];

export const topics = [
  {
    title: "Attachment Theory",
    text: "Explore how early bonds may shape the ways we seek closeness and safety.",
    time: "8 min",
    icon: "heart" as IconName,
    category: "Relationships",
  },
  {
    title: "People-Pleasing",
    text: "Understand why saying yes can feel safer than expressing what you need.",
    time: "6 min",
    icon: "leaf" as IconName,
    category: "Self-awareness",
  },
  {
    title: "Emotional Boundaries",
    text: "Learn gentle ways to protect your energy while staying connected.",
    time: "7 min",
    icon: "spark" as IconName,
    category: "Relationships",
  },
  {
    title: "Emotional Regulation",
    text: "Practical ways to make space for a feeling before choosing your next step.",
    time: "9 min",
    icon: "mood" as IconName,
    category: "Wellbeing",
  },
  {
    title: "Learned Helplessness",
    text: "Why repeated setbacks can make change feel impossible—and how agency returns.",
    time: "10 min",
    icon: "growth" as IconName,
    category: "Self-awareness",
  },
  {
    title: "Hypervigilance",
    text: "A gentle guide to understanding why your mind may stay alert for danger.",
    time: "7 min",
    icon: "moon" as IconName,
    category: "Wellbeing",
  },
  {
    title: "Childhood Conditioning",
    text: "Notice inherited rules and decide which ones still belong in your life.",
    time: "11 min",
    icon: "book" as IconName,
    category: "Self-awareness",
  },
  {
    title: "Self-Esteem",
    text: "Build a kinder inner relationship that is not dependent on achievement.",
    time: "8 min",
    icon: "heart" as IconName,
    category: "Growth",
  },
];

export const communityGroups = [
  { id: "quiet-study", name: "Quiet Study Circle", text: "Gentle study check-ins and kinder plans.", tags: ["Learning", "Quiet time", "Academic pressure"], icon: "student" as IconName },
  { id: "creative-corner", name: "Creative Corner", text: "Share prompts, sketches, music, and small ideas.", tags: ["Art", "Music", "Writing"], icon: "palette" as IconName },
  { id: "soft-starts", name: "Soft Starts", text: "A calm place for routines, rest, and starting again.", tags: ["Rest & sleep", "Nature", "Movement"], icon: "leaf" as IconName },
  { id: "friendship", name: "Friendship & Boundaries", text: "Talk through connection, confidence, and limits.", tags: ["Friends", "Relationships", "Confidence & overthinking"], icon: "heart" as IconName },
];
