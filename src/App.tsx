import { useEffect, useState } from "react";
import { AppShell } from "./components/AppShell";
import { RouteAnnouncer, SkipLink, useRouteFocus } from "./components/RouteFocus";
import { Settings } from "./components/Settings";
import { defaultProfile } from "./data/profile";
import { localDateKey, todayKey, useCurrentTime } from "./lib/dates";
import { navigate, titleFor, useRoute } from "./lib/router";
import { recordActivity, useSavedState } from "./lib/storage";
import { Community } from "./pages/Community";
import { Companion } from "./pages/Companion";
import { ContactPage } from "./pages/Contact";
import { AstrologyGraph, MaximalAstrologyGraph } from "./pages/cosmic/AstrologyGraph";
import { Cosmic } from "./pages/cosmic/Cosmic";
import { TarotZone } from "./pages/cosmic/TarotZone";
import { ZodiacAtlas } from "./pages/cosmic/ZodiacAtlas";
import { Creative } from "./pages/creative/Creative";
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
import { type ActivityItem, type CommunityPost, type MoodCheckIn, type Page, type UserProfile } from "./types";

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
  const logActivity = (action: string, area: string) => recordActivity(setActivity, action, area);
  const saveCheckIn = (entry: Omit<MoodCheckIn, "id" | "date">) => {
    const date = todayKey();
    setCheckIns((items) => {
      const next = items.filter((item) => item.date !== date);
      return [...next, { ...entry, id: date, date }].sort((a, b) => a.date.localeCompare(b.date)).slice(-365);
    });
    setMood(entry.mood);
    logActivity("Saved a mood check-in", "Mood Journey");
  };
  const setPage = (p: Page) => {
    if (p !== page) logActivity("Opened a section", p);
    navigate(p);
  };
  const finishOnboarding = (nextProfile: UserProfile) => {
    setProfile(nextProfile);
    logActivity("Completed preferences", "Onboarding");
    setPage("dashboard");
  };
  let content: React.ReactNode;
    switch (page) {
      case "dashboard":
        content = <Dashboard setPage={setPage} mood={mood} setMood={(nextMood) => saveCheckIn({ mood: nextMood, tags: [], note: "" })} profile={profile} checkIns={checkIns} />;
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
  if (page === "home") return <><SkipLink /><Landing setPage={setPage} /><RouteAnnouncer message={announcement} /></>;
  if (page === "onboarding") return <><SkipLink /><Onboarding finish={finishOnboarding} /><RouteAnnouncer message={announcement} /></>;
  return (
    <>
      <SkipLink />
      <RouteAnnouncer message={announcement} />
      <AppShell page={page} setPage={setPage} openSettings={() => setSettings(true)} profile={profile}>
        {content}
      </AppShell>
      {settings && <Settings close={() => setSettings(false)} profile={profile} setProfile={setProfile} checkIns={checkIns} activity={activity} clearLocalData={() => { Object.keys(localStorage).filter((key) => key.startsWith("manasika.")).forEach((key) => localStorage.removeItem(key)); setCheckIns([]); setPosts([]); setJoinedGroups([]); setActivity([]); setProfile(defaultProfile); setMood(null); }} />}
    </>
  );
}
