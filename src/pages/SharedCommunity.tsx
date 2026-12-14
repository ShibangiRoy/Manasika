import { useEffect, useId, useMemo, useState } from "react";
import { useFeedback } from "../components/Feedback";
import { Icon } from "../components/Icon";
import { Button, EmptyState, ErrorState, Kicker, PageHeader, Skeleton, Tag } from "../components/ui";
import { communityGroups } from "../data/content";
import { useAuth } from "../lib/auth";
import { localeFor, useT } from "../lib/i18n";
import { usePreferences } from "../lib/preferences";
import { navigate } from "../lib/router";
import { authorTagFor, deletePost, publishPost, reportPost, type SharedPost, watchPosts } from "../services/community";
import { type CommunityPost, type UserProfile } from "../types";

const MAX_LENGTH = 500;

function useRelativeTime() {
  const { language } = usePreferences();
  return useMemo(() => {
    const format = new Intl.RelativeTimeFormat(localeFor(language), { numeric: "auto" });
    return (time: number) => {
      const minutes = Math.round((time - Date.now()) / 60_000);
      if (Math.abs(minutes) < 60) return format.format(minutes, "minute");
      const hours = Math.round(minutes / 60);
      if (Math.abs(hours) < 24) return format.format(hours, "hour");
      return format.format(Math.round(hours / 24), "day");
    };
  }, [language]);
}

/** The shared community: moderated posts in circles. Guests can read; posting needs an account. */
export function SharedCommunity({ profile, joinedGroups, setJoinedGroups, onActivity }: {
  profile: UserProfile;
  posts: CommunityPost[];
  setPosts: React.Dispatch<React.SetStateAction<CommunityPost[]>>;
  joinedGroups: string[];
  setJoinedGroups: React.Dispatch<React.SetStateAction<string[]>>;
  onActivity: (action: string) => void;
}) {
  const t = useT();
  const { toast, confirm } = useFeedback();
  const auth = useAuth();
  const relative = useRelativeTime();
  const user = auth.status === "signed-in" ? auth.user : null;
  const [filter, setFilter] = useState<string | null>(null);
  const [posts, setPosts] = useState<SharedPost[] | null>(null);
  const [feedError, setFeedError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [circle, setCircle] = useState(communityGroups[0].id);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [support, setSupport] = useState(false);
  const [myTag, setMyTag] = useState("");
  const ids = { circle: useId(), text: useId() };
  const circleName = (id: string) => t(communityGroups.find((group) => group.id === id)?.name ?? id);
  const postingName = user?.displayName || profile.name || t("A Manasika student");

  useEffect(() => {
    setPosts(null);
    setFeedError(false);
    return watchPosts(filter, setPosts, () => setFeedError(true));
  }, [filter, retry]);

  useEffect(() => {
    if (!user) { setMyTag(""); return; }
    void authorTagFor(user.uid).then(setMyTag);
  }, [user]);

  const share = async () => {
    const text = draft.trim();
    if (!text) return;
    setBusy(true);
    setError("");
    setSupport(false);
    try {
      const result = await publishPost({ circle, text, name: postingName });
      if (result.status === "support") {
        setSupport(true);
        return;
      }
      setDraft("");
      onActivity("Shared a community post");
      toast({ message: t("Shared with {circle}.", { circle: circleName(circle) }) });
      if (result.concern) toast({ tone: "info", message: t("If things feel heavy, Find Support lists people you can talk to today."), action: { label: t("Find Support"), onClick: () => navigate("support") } });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Something went wrong. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (post: SharedPost) => {
    if (!await confirm({ title: t("Delete this post?"), message: t("It will be removed for everyone."), confirmLabel: t("Delete"), cancelLabel: t("Cancel"), danger: true })) return;
    try {
      await deletePost(post.id);
      toast({ message: t("Post deleted.") });
    } catch (caught) {
      toast({ tone: "error", message: caught instanceof Error ? caught.message : t("Something went wrong. Please try again.") });
    }
  };

  const report = async (post: SharedPost) => {
    if (!await confirm({ title: t("Report this post?"), message: t("Report posts that are unkind, unsafe, or share someone’s personal details. Posts reported by several people are hidden."), confirmLabel: t("Report"), cancelLabel: t("Cancel") })) return;
    try {
      await reportPost(post.id, "");
      toast({ message: t("Thanks for letting us know.") });
    } catch (caught) {
      toast({ tone: "error", message: caught instanceof Error ? caught.message : t("Something went wrong. Please try again.") });
    }
  };

  const toggleGroup = (id: string) => {
    const joined = joinedGroups.includes(id);
    setJoinedGroups((items) => (joined ? items.filter((item) => item !== id) : [...items, id]));
    onActivity(joined ? "Left a group" : "Joined a group");
  };

  return (
    <div className="page community-page">
      <PageHeader eyebrow={t("Find your people")} title={t("A little less alone.")} text={t("Kind, moderated circles where students share what they’re working through.")} action={<span className="privacy-pill"><Icon name="heart" /> {t("Kindness first")}</span>} />
      <div className="community-notice">
        <Icon name="lock" />
        <p><b>{t("How this space stays safe")}</b> {t("Every post is checked before it appears. Only your display name is shown. No contact details or links. This isn’t a crisis service —")} <button type="button" className="text-link" onClick={() => navigate("support")}>{t("find support now")}</button>.</p>
      </div>

      <div className="community-layout">
        <section className="community-main">
          {user ? (
            <form className="community-composer" onSubmit={(event) => { event.preventDefault(); void share(); }}>
              <Kicker>{t("Share a small thought")}</Kicker>
              <h2>{t("You can be here without having it all figured out.")}</h2>
              <label className="field" htmlFor={ids.circle}><span>{t("Choose a circle")}</span>
                <select id={ids.circle} value={circle} onChange={(event) => setCircle(event.target.value)}>{communityGroups.map((group) => <option key={group.id} value={group.id}>{t(group.name)}</option>)}</select>
              </label>
              <label className="visually-hidden" htmlFor={ids.text}>{t("Your post")}</label>
              <textarea id={ids.text} maxLength={MAX_LENGTH} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={t("Share a question, a small win, or something you are working through…")} />
              {error && <p className="auth-error" role="alert"><Icon name="close" size={16} /> {error}</p>}
              {support && (
                <div className="community-support" role="alert">
                  <Icon name="heart" />
                  <div>
                    <b>{t("We didn’t post this — we want to make sure you’re okay.")}</b>
                    <p>{t("It sounds like you’re carrying something really heavy. You deserve support from a person right now: call Tele-MANAS on 14416 (free, 24/7), or 112 in an emergency.")}</p>
                    <Button variant="secondary" icon="arrow" onClick={() => navigate("support")}>{t("Find Support")}</Button>
                  </div>
                </div>
              )}
              <div className="community-compose-footer">
                <small>{t("Posting as {name}", { name: postingName })} · {draft.length}/{MAX_LENGTH}</small>
                <Button type="submit" disabled={!draft.trim() || busy}>{busy ? t("Checking and sharing…") : t("Share")}</Button>
              </div>
            </form>
          ) : (
            <div className="community-composer community-guest">
              <Kicker>{t("Join the conversation")}</Kicker>
              <h2>{t("Reading is open to everyone. Log in to share.")}</h2>
              <p>{t("An account keeps the community kind and accountable. Only your display name is ever shown.")}</p>
              <Button icon="arrow" onClick={() => navigate("auth", { search: "?next=%2Fcommunity" })}>{t("Log in to share")}</Button>
            </div>
          )}

          <div className="community-feed-head">
            <div><Kicker>{t("Recent posts")}</Kicker><h2>{t("Community board")}</h2></div>
          </div>
          <div className="kicker community-filters" role="group" aria-label={t("Filter by circle")}>
            <Tag active={filter === null} onClick={() => setFilter(null)}>{t("All circles")}</Tag>
            {communityGroups.map((group) => <Tag key={group.id} active={filter === group.id} onClick={() => setFilter(group.id)}>{t(group.name)}</Tag>)}
          </div>
          {feedError ? (
            <ErrorState text={t("The community board didn’t load. Check your connection.")} onRetry={() => setRetry((value) => value + 1)} />
          ) : posts === null ? (
            <div className="community-feed" aria-busy="true">{[0, 1, 2].map((key) => <Skeleton key={key} height={110} />)}</div>
          ) : posts.length === 0 ? (
            <EmptyState icon="users" title={t("No posts here yet.")} text={user ? t("Be the first to share something kind.") : t("Log in to share the first post.")} />
          ) : (
            <div className="community-feed">
              {posts.map((post) => {
                const mine = Boolean(myTag) && post.authorHash === myTag;
                return (
                  <article className="community-post" key={post.id}>
                    <div className="community-post-meta">
                      <span className="avatar" aria-hidden="true">{post.authorName.trim().slice(0, 1).toUpperCase() || "M"}</span>
                      <div>
                        <b>{mine ? t("You") : post.authorName}</b>
                        <small>{circleName(post.circle)} · <time dateTime={new Date(post.createdAt).toISOString()}>{relative(post.createdAt)}</time></small>
                      </div>
                      {mine
                        ? <button type="button" aria-label={t("Delete post")} onClick={() => void remove(post)}><Icon name="trash" /></button>
                        : user && <button type="button" className="community-report" onClick={() => void report(post)}>{t("Report")}</button>}
                    </div>
                    <p>{post.text}</p>
                  </article>
                );
              })}
            </div>
          )}
        </section>
        <aside className="community-aside">
          <Kicker>{t("Circles")}</Kicker>
          <h2>{t("Find a gentle fit")}</h2>
          {communityGroups.map((group) => {
            const joined = joinedGroups.includes(group.id);
            return (
              <article className="group-mini" key={group.id}>
                <span className="card-icon"><Icon name={group.icon} /></span>
                <b>{t(group.name)}</b>
                <p>{t(group.text)}</p>
                <div className="group-mini-actions">
                  <button type="button" onClick={() => setFilter(group.id)}>{t("Read posts")} <Icon name="arrow" /></button>
                  <button type="button" aria-pressed={joined} onClick={() => toggleGroup(group.id)}>{joined ? t("Joined") : t("Join")}</button>
                </div>
              </article>
            );
          })}
        </aside>
      </div>
    </div>
  );
}
