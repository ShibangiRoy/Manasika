export type Page =
  | "home"
  | "onboarding"
  | "dashboard"
  | "discover"
  | "reflection"
  | "mood"
  | "scenario"
  | "peace"
  | "student"
  | "creative"
  | "cosmic"
  | "zodiac-atlas"
  | "tarot"
  | "astro-graph"
  | "astro-graph-maximal"
  | "growth"
  | "companion"
  | "support"
  | "contact"
  | "community"
  | "auth";

export type IconName =
  | "home"
  | "book"
  | "journal"
  | "mood"
  | "spark"
  | "leaf"
  | "student"
  | "palette"
  | "moon"
  | "growth"
  | "chat"
  | "heart"
  | "arrow"
  | "lock"
  | "menu"
  | "close"
  | "settings"
  | "check"
  | "play"
  | "search"
  | "plus"
  | "trash"
  | "clock"
  | "edit"
  | "users"
  | "eye"
  | "eye-off"
  | "logout"
  | "user"
  | "mail";

export type UserProfile = {
  name: string;
  likes: string[];
  dislikes: string[];
  supportGoals: string[];
  insightsEnabled: boolean;
};

export type MoodCheckIn = {
  id: string;
  date: string;
  mood: number;
  tags: string[];
  note: string;
};

/** A check-in update: the mood, plus details only when they are being changed. */
export type CheckInUpdate = { mood: number; tags?: string[]; note?: string };

export type CommunityPost = {
  id: string;
  groupId: string;
  group: string;
  text: string;
  createdAt: string;
};

export type ActivityItem = { id: string; date: string; action: string; area: string };

export type ReflectionEntry = { id: number; date: string; localDay?: string; title: string; text: string; mood?: number | null };
