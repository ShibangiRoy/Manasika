import { useEffect, useState } from "react";
import { PageSkeleton } from "../components/PageSkeleton";
import { sharedCommunityEnabled } from "../services/community";
import { SharedCommunity } from "./SharedCommunity";
import { Icon } from "../components/Icon";
import { Button, Kicker, PageHeader, Tag } from "../components/ui";
import { communityGroups } from "../data/content";
import { type CommunityPost, type UserProfile } from "../types";

type CommunityProps = {
  profile: UserProfile;
  posts: CommunityPost[];
  setPosts: React.Dispatch<React.SetStateAction<CommunityPost[]>>;
  joinedGroups: string[];
  setJoinedGroups: React.Dispatch<React.SetStateAction<string[]>>;
  onActivity: (action: string) => void;
};

/** The shared, moderated community when it's switched on; otherwise a private local journal. */
export function Community(props: CommunityProps) {
  const [mode, setMode] = useState<"checking" | "shared" | "local">("checking");
  useEffect(() => {
    let active = true;
    void sharedCommunityEnabled().then((enabled) => { if (active) setMode(enabled ? "shared" : "local"); });
    return () => { active = false; };
  }, []);
  if (mode === "checking") return <PageSkeleton />;
  return mode === "shared" ? <SharedCommunity {...props} /> : <LocalCommunity {...props} />;
}

function LocalCommunity({
  profile,
  posts,
  setPosts,
  joinedGroups,
  setJoinedGroups,
  onActivity,
}: {
  profile: UserProfile;
  posts: CommunityPost[];
  setPosts: React.Dispatch<React.SetStateAction<CommunityPost[]>>;
  joinedGroups: string[];
  setJoinedGroups: React.Dispatch<React.SetStateAction<string[]>>;
  onActivity: (action: string) => void;
}) {
  const [tab, setTab] = useState<"feed" | "groups">("feed");
  const [groupId, setGroupId] = useState(communityGroups[0].id);
  const [draft, setDraft] = useState("");
  const rankedGroups = [...communityGroups].sort((a, b) => {
    const score = (tags: string[]) => tags.filter((tag) => [...profile.likes, ...profile.supportGoals].includes(tag)).length;
    return score(b.tags) - score(a.tags);
  });
  const publish = () => {
    const text = draft.trim();
    if (!text) return;
    const group = communityGroups.find((item) => item.id === groupId)!;
    setPosts((items) => [{ id: crypto.randomUUID(), groupId, group: group.name, text, createdAt: new Date().toISOString() }, ...items].slice(0, 100));
    onActivity("Saved a community draft");
    setDraft("");
  };
  const toggleGroup = (id: string) => {
    const joined = joinedGroups.includes(id);
    setJoinedGroups((items) => joined ? items.filter((item) => item !== id) : [...items, id]);
    onActivity(joined ? "Left a group" : "Joined a group");
  };
  return (
    <div className="page community-page">
      <PageHeader eyebrow="Find your people" title="A little less alone." text="Explore supportive circles and share at your own pace." action={<span className="privacy-pill"><Icon name="heart" /> Kindness first</span>} />
      <div className="community-tabs">
        <Tag active={tab === "feed"} onClick={() => setTab("feed")}>Community posts</Tag>
        <Tag active={tab === "groups"} onClick={() => setTab("groups")}>Find groups</Tag>
      </div>
      <div className="community-notice"><Icon name="lock" /><p><b>Local preview</b> Posts and group choices are stored only in this browser. They are not sent to other people or shared across devices.</p></div>
      {tab === "feed" ? (
        <div className="community-layout">
          <section className="community-main">
            <div className="community-composer">
              <Kicker>Share a small thought</Kicker>
              <h2>You can be here without having it all figured out.</h2>
              <label className="field"><span>Choose a circle</span><select value={groupId} onChange={(event) => setGroupId(event.target.value)}>{communityGroups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}</select></label>
              <textarea maxLength={500} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Share a question, a small win, or something you are working through…" />
              <div className="community-compose-footer"><small>{draft.length}/500 · Keep identifying details private</small><Button onClick={publish} disabled={!draft.trim()}>Save post</Button></div>
            </div>
            <div className="community-feed-head"><div><Kicker>Recent reflections</Kicker><h2>Community board</h2></div><span>{posts.length} saved locally</span></div>
            {posts.length ? posts.map((post) => <article className="community-post" key={post.id}><div className="community-post-meta"><span className="avatar">{profile.name.trim().slice(0, 1).toUpperCase() || "M"}</span><div><b>{profile.name || "You"}</b><small>{post.group} · {new Date(post.createdAt).toLocaleDateString()}</small></div><button aria-label="Delete post" onClick={() => setPosts((items) => items.filter((item) => item.id !== post.id))}><Icon name="trash" /></button></div><p>{post.text}</p><small className="local-only-label">Saved in this browser only</small></article>) : <div className="community-empty"><span className="card-icon"><Icon name="users" /></span><h3>Your board is quiet for now.</h3><p>Write a first thought above. It will stay on this device until a real community service is connected.</p></div>}
          </section>
          <aside className="community-aside"><Kicker>Circles for you</Kicker><h2>Find a gentle fit</h2>{rankedGroups.slice(0, 3).map((group) => <article className="group-mini" key={group.id}><span className="card-icon"><Icon name={group.icon} /></span><b>{group.name}</b><p>{group.text}</p><button onClick={() => { setTab("groups"); setGroupId(group.id); }}>Explore circle <Icon name="arrow" /></button></article>)}</aside>
        </div>
      ) : (
        <section className="community-groups"><div className="community-feed-head"><div><Kicker>Based on what you chose</Kicker><h2>Find your circle</h2></div><span>{joinedGroups.length} joined</span></div><p className="community-intro">Suggestions use only the interests you selected. Your check-ins and journal are never used to match groups.</p><div className="group-grid">{rankedGroups.map((group) => { const joined = joinedGroups.includes(group.id); return <article className="group-card" key={group.id}><span className="card-icon"><Icon name={group.icon} /></span><h3>{group.name}</h3><p>{group.text}</p><div className="tag-wrap">{group.tags.map((tag) => <span className="group-tag" key={tag}>{tag}</span>)}</div><Button variant={joined ? "secondary" : "primary"} onClick={() => toggleGroup(group.id)}>{joined ? "Leave circle" : "Join circle"}</Button></article>; })}</div></section>
      )}
    </div>
  );
}
