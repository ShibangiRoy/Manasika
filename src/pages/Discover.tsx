import { useEffect, useRef, useState } from "react";
import { Icon } from "../components/Icon";
import { Button, EmptyState, Kicker, PageHeader, Tag } from "../components/ui";
import { type Article, articleCategories, articles, searchArticles } from "../data/articles";
import { useSavedState } from "../lib/storage";
import { type Page } from "../types";

/** Reading progress per article, used by My Space's "Continue learning". */
export type ReadingProgress = Record<string, { openedAt: string; readAt?: string }>;
export const READING_PROGRESS_KEY = "manasika.discover.progress.v1";

/** The open article lives in the URL (/discover?topic=…) so Back closes it and links can be shared. */
function topicFromUrl() {
  return new URLSearchParams(window.location.search).get("topic");
}

export function Discover({ setPage }: { setPage: (p: Page) => void }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("All topics");
  const [topicId, setTopicId] = useState<string | null>(topicFromUrl);
  const [progress, setProgress] = useSavedState<ReadingProgress>(READING_PROGRESS_KEY, {});
  const article = articles.find((item) => item.id === topicId) ?? null;
  const shown = searchArticles(search, category);

  // Opening an article by link (e.g. from My Space) counts as starting it, too.
  useEffect(() => {
    if (!topicId || !articles.some((item) => item.id === topicId)) return;
    setProgress((current) => (current[topicId] ? current : { ...current, [topicId]: { openedAt: new Date().toISOString() } }));
  }, [topicId, setProgress]);

  // Follow Back/Forward between the list and an article.
  useEffect(() => {
    const sync = () => setTopicId(topicFromUrl());
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const openArticle = (item: Article) => {
    window.history.pushState({ page: "discover" }, "", `${window.location.pathname}?topic=${item.id}`);
    setTopicId(item.id);
    setProgress((current) => ({ ...current, [item.id]: { ...current[item.id], openedAt: new Date().toISOString() } }));
    window.scrollTo({ top: 0, behavior: "auto" });
  };
  const closeArticle = () => {
    if (topicFromUrl()) window.history.back();
    else setTopicId(null);
  };
  const markRead = (item: Article) => setProgress((current) => (current[item.id]?.readAt ? current : {
    ...current,
    [item.id]: { openedAt: current[item.id]?.openedAt ?? new Date().toISOString(), readAt: new Date().toISOString() },
  }));

  if (article) return <ArticleView article={article} onBack={closeArticle} onRead={() => markRead(article)} read={!!progress[article.id]?.readAt} setPage={setPage} />;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Psychology, made human"
        title="Discover yourself with curiosity."
        text="Accessible ideas to help you understand patterns — not put yourself in a box."
      />
      <div className="library-tools">
        <label className="search">
          <Icon name="search" />
          <span className="visually-hidden">Search topics</span>
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search a topic, like sleep, exams or anxiety…" />
        </label>
        <div className="filter-row">
          {articleCategories.map((c) => (
            <Tag key={c} active={category === c} onClick={() => setCategory(c)}>{c}</Tag>
          ))}
        </div>
      </div>
      {shown.length ? (
        <div className="topic-grid">
          {shown.map((item, i) => (
            <article key={item.id} className={`topic-card topic-tone-${i % 4}`}>
              <div className="topic-art"><Icon name={item.icon} size={29} /></div>
              <span>{item.category} · {item.minutes} min{progress[item.id]?.readAt ? " · Read" : ""}</span>
              <h2>{item.title}</h2>
              <p>{item.summary}</p>
              <button type="button" onClick={() => openArticle(item)}>
                {progress[item.id]?.readAt ? "Read again" : progress[item.id] ? "Continue reading" : "Read article"} <Icon name="arrow" />
              </button>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon="search"
          title="No topics found"
          text={`Nothing matches “${search}”. Try a simpler word, like “stress”, “sleep” or “friends”.`}
          action={<Button variant="secondary" onClick={() => { setSearch(""); setCategory("All topics"); }}>Clear filters</Button>}
        />
      )}
    </div>
  );
}

function ArticleView({ article, onBack, onRead, read, setPage }: { article: Article; onBack: () => void; onRead: () => void; read: boolean; setPage: (p: Page) => void }) {
  const endRef = useRef<HTMLDivElement>(null);
  // Count the article as read once its end scrolls into view.
  useEffect(() => {
    const end = endRef.current;
    if (!end || read || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) onRead(); }, { threshold: 0.6 });
    observer.observe(end);
    return () => observer.disconnect();
  }, [read, onRead]);

  return (
    <div className="page article-page">
      <button type="button" className="back-link" onClick={onBack}>← Back to library</button>
      <article className="article">
        <Kicker>{article.category} · {article.minutes} min read{read ? " · Read" : ""}</Kicker>
        <h1>{article.title}</h1>
        <p className="lead">{article.summary}</p>
        <div className="article-note">
          <Icon name="heart" />
          <p>This article offers educational ideas, not a diagnosis. Take what feels useful and leave the rest.</p>
        </div>
        <h2>What might this look like?</h2>
        <p>{article.looksLike}</p>
        <details open>
          <summary>The psychology, in everyday language</summary>
          <p>{article.psychology}</p>
        </details>
        <details>
          <summary>A real-life example</summary>
          <p>{article.example}</p>
        </details>
        <details open>
          <summary>Practical takeaways</summary>
          <ul className="article-takeaways">{article.takeaways.map((item) => <li key={item}>{item}</li>)}</ul>
        </details>
        <details>
          <summary>When to reach out for support</summary>
          <p>{article.seekHelp}</p>
        </details>
        <div className="reflection-callout" ref={endRef}>
          <Icon name="journal" />
          <div>
            <small>REFLECTION PROMPT</small>
            <h3>{article.reflect}</h3>
            <Button onClick={() => setPage("reflection")} icon="arrow">Reflect in your journal</Button>
          </div>
        </div>
      </article>
    </div>
  );
}
