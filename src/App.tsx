import { Suspense, useCallback, useEffect, useState } from "react";
import { AccountSync } from "./components/AccountSync";
import { AppShell } from "./components/AppShell";
import { CosmicOff } from "./components/CosmicOff";
import { useFeedback } from "./components/Feedback";
import { PageSkeleton } from "./components/PageSkeleton";
import { RouteAnnouncer, SkipLink, useRouteFocus } from "./components/RouteFocus";
import { Settings } from "./components/Settings";
import { defaultProfile } from "./data/profile";
import { localDateKey, todayKey, useCurrentTime } from "./lib/dates";
import { AstrologyGraph, Auth, Community, Companion, Cosmic, Creative, MaximalAstrologyGraph, TarotZone, ZodiacAtlas } from "./lib/lazyPages";
import { navigate, titleFor, useRoute } from "./lib/router";
import { resetPreferences, usePreferences } from "./lib/preferences";
import { recordActivity, useSavedState } from "./lib/storage";
import { useDailyReminder } from "./lib/useDailyReminder";
import { ContactPage } from "./pages/Contact";
import { Dashboard } from "./pages/Dashboard";
import { Discover } from "./pages/Discover";
import { Growth } from "./pages/Growth";
import { Landing } from "./pages/Landing";
import { NotFound } from "./pages/NotFound";
import { MoodJourney } from "./pages/MoodJourney";
import { Onboarding } from "./pages/Onboarding";
import { Peace } from "./pages/Peace";
import { Reflection } from "./pages/Reflection";
import { Scenario } from "./pages/Scenario";
import { StudentLife } from "./pages/StudentLife";
import { Support } from "./pages/Support";
import { warmCreativeApi } from "./services/creativeMediaApi";
import { type ActivityItem, type CheckInUpdate, type CommunityPost, type MoodCheckIn, type Page, type UserProfile } from "./types";

export default function App() {
  const route = useRoute();
  const page = route.page;
  const announcement = useRouteFocus(page, titleFor(page));
  useEffect(() => { void warmCreativeApi(); }, []);
  const currentTime = useCurrentTime();
  const [profile, setProfile] = useSavedState<UserProfile>("manasika.profile.v1", defaultProfile);
  const [checkIns, setCheckIns] = useSavedState<MoodCheckIn[]>("manasika.checkins.v1", []);
  const [posts, setPosts] = useSavedState<CommunityPost[]>("manasika.community.posts.v1", []);
  const [joinedGroups, setJoinedGroups] = useSavedState<string[]>("manasika.community.groups.v1", []);
  const [activity, setActivity] = useSavedState<ActivityItem[]>("manasika.activity.v1", []);
  const [mood, setMood] = useState<number | null>(() => checkIns.find((item) => item.date === todayKey())?.mood ?? null);
  const activeDay = localDateKey(currentTime);
  useEffect(() => {
    setMood(checkIns.find((item) => item.date === activeDay)?.mood ?? null);
  }, [activeDay, checkIns]);
  const [settings, setSettings] = useState(false);
  const preferences = usePreferences();
  const { toast } = useFeedback();
  const remind = useCallback((message: string, goTo: Page) => toast({ tone: "info", message, action: { label: "Check in", onClick: () => navigate(goTo) } }), [toast]);
  useDailyReminder(checkIns, remind);
  const logActivity = (action: string, area: string) => recordActivity(setActivity, action, area);
  /** Saves today's check-in, merging into any existing entry so a mood-only update never erases tags or notes. */
  const saveCheckIn = (entry: CheckInUpdate) => {
    const date = todayKey();
    setCheckIns((items) => {
      const existing = items.find((item) => item.date === date);
      const merged: MoodCheckIn = {
        id: date,
        date,
        mood: entry.mood,
        tags: entry.tags ?? existing?.tags ?? [],
        note: entry.note ?? existing?.note ?? "",
      };
      return [...items.filter((item) => item.date !== date), merged].sort((a, b) => a.date.localeCompare(b.date)).slice(-365);
    });
    setMood(entry.mood);
    logActivity("Saved a mood check-in", "Mood Journey");
  };
  // Navigation isn't logged as activity: My Growth shows meaningful moments, not clicks.
  const setPage = (p: Page) => navigate(p);
  const finishOnboarding = (nextProfile: UserProfile) => {
    setProfile(nextProfile);
    logActivity("Completed preferences", "Onboarding");
    setPage("dashboard");
  };
  const cosmicPages: Page[] = ["cosmic", "zodiac-atlas", "tarot", "astro-graph", "astro-graph-maximal"];
  let content: React.ReactNode;
    switch (page) {
      case "dashboard":
        content = <Dashboard setPage={setPage} mood={mood} setMood={(nextMood) => saveCheckIn({ mood: nextMood })} profile={profile} checkIns={checkIns} />;
        break;
      case "discover":
        content = <Discover setPage={setPage} />;
        break;
      case "reflection":
        content = <Reflection onActivity={() => logActivity("Saved a reflection", "Reflection")} checkIns={checkIns} setPage={setPage} />;
        break;
      case "mood":
        content = <MoodJourney mood={mood} setMood={setMood} checkIns={checkIns} onSave={saveCheckIn} />;
        break;
      case "scenario":
        content = <Scenario />;
        break;
      case "peace":
        content = <Peace />;
        break;
      case "student":
        content = <StudentLife setPage={setPage} />;
        break;
      case "growth":
        content = <Growth checkIns={checkIns} activity={activity} />;
        break;
      case "creative":
        content = <Creative />;
        break;
      case "cosmic":
        content = <Cosmic setPage={setPage} />;
        break;
      case "zodiac-atlas":
        content = <ZodiacAtlas setPage={setPage} />;
        break;
      case "tarot":
        content = <TarotZone setPage={setPage} />;
        break;
      case "astro-graph":
        content = <AstrologyGraph setPage={setPage} />;
        break;
      case "astro-graph-maximal":
        content = <MaximalAstrologyGraph setPage={setPage} />;
        break;
      case "companion":
        content = <Companion setPage={setPage} profile={profile} />;
        break;
      case "support":
        content = <Support />;
        break;
      case "contact":
        content = <ContactPage />;
        break;
      case "community":
        content = <Community profile={profile} posts={posts} setPosts={setPosts} joinedGroups={joinedGroups} setJoinedGroups={setJoinedGroups} onActivity={(action) => logActivity(action, "Community")} />;
        break;
      case "not-found":
        content = <NotFound setPage={setPage} />;
        break;
      default:
        content = null;
    }
  if (!preferences.cosmicEnabled && page !== "not-found" && cosmicPages.includes(page)) content = <CosmicOff />;
  if (page === "home") return <><SkipLink /><Landing setPage={setPage} /><RouteAnnouncer message={announcement} /><AccountSync /></>;
  if (page === "auth") return <><SkipLink /><Suspense fallback={<PageSkeleton />}><Auth onExit={() => setPage("home")} /></Suspense><RouteAnnouncer message={announcement} /><AccountSync /></>;
  if (page === "onboarding") return <><SkipLink /><Onboarding finish={finishOnboarding} onExit={() => setPage("home")} /><RouteAnnouncer message={announcement} /><AccountSync /></>;
  return (
    <>
      <SkipLink />
      <RouteAnnouncer message={announcement} />
      <AccountSync />
      <AppShell page={page} setPage={setPage} openSettings={() => setSettings(true)} profile={profile}>
        <Suspense fallback={<PageSkeleton />}>{content}</Suspense>
      </AppShell>
      {settings && <Settings close={() => setSettings(false)} profile={profile} setProfile={setProfile} activity={activity} clearLocalData={() => { Object.keys(localStorage).filter((key) => key.startsWith("manasika.")).forEach((key) => localStorage.removeItem(key)); resetPreferences(); setCheckIns([]); setPosts([]); setJoinedGroups([]); setActivity([]); setProfile(defaultProfile); setMood(null); }} />}
    </>
  );
}
