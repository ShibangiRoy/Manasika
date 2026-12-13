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


export const communityGroups = [
  { id: "quiet-study", name: "Quiet Study Circle", text: "Gentle study check-ins and kinder plans.", tags: ["Learning", "Quiet time", "Academic pressure"], icon: "student" as IconName },
  { id: "creative-corner", name: "Creative Corner", text: "Share prompts, sketches, music, and small ideas.", tags: ["Art", "Music", "Writing"], icon: "palette" as IconName },
  { id: "soft-starts", name: "Soft Starts", text: "A calm place for routines, rest, and starting again.", tags: ["Rest & sleep", "Nature", "Movement"], icon: "leaf" as IconName },
  { id: "friendship", name: "Friendship & Boundaries", text: "Talk through connection, confidence, and limits.", tags: ["Friends", "Relationships", "Confidence & overthinking"], icon: "heart" as IconName },
];
