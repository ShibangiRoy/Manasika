import { useState } from "react";
import { Icon } from "../components/Icon";
import { Button, Kicker, PageHeader, Tag } from "../components/ui";
import { topics } from "../data/content";
import { type Page } from "../types";

export function Discover({ setPage }: { setPage: (p: Page) => void }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All topics");
  const [article, setArticle] = useState<(typeof topics)[0] | null>(null);
  const shown = topics.filter(
    (t) =>
      (category === "All topics" || t.category === category) &&
      `${t.title} ${t.text} ${t.category}`.toLowerCase().includes(search.trim().toLowerCase()),
  );
  if (article)
    return (
      <div className="page article-page">
        <button className="back-link" onClick={() => setArticle(null)}>
          ← Back to library
        </button>
        <article className="article">
          <Kicker>
            {article.category} · {article.time} read
          </Kicker>
          <h1>{article.title}</h1>
          <p className="lead">{article.text}</p>
          <div className="article-note">
            <Icon name="heart" />
            <p>
              This article offers educational ideas, not a diagnosis. Take what feels useful and
              leave the rest.
            </p>
          </div>
          <h2>What might this look like?</h2>
          <p>
            Sometimes, a familiar emotional pattern can become an automatic response. You might
            notice yourself agreeing before checking what you want, feeling responsible for someone
            else’s disappointment, or treating rest as something you must earn.
          </p>
          <details open>
            <summary>The psychology, in everyday language</summary>
            <p>
              Psychologists describe boundaries as the limits that help us understand where our
              responsibilities end and another person’s begin. They can be flexible and caring;
              having a boundary does not mean you care less.
            </p>
          </details>
          <details>
            <summary>A real-life example</summary>
            <p>
              A classmate asks for your notes the night before an exam. You want to help, but you
              also need to revise. A boundary might sound like: “I can share the first two chapters
              tonight, but I need the rest of the evening for my own preparation.”
            </p>
          </details>
          <details>
            <summary>Practical takeaways</summary>
            <p>
              Pause before answering. Name what you can offer. Keep explanations simple. Remember
              that another person’s reaction is information, not proof that your choice was wrong.
            </p>
          </details>
          <div className="reflection-callout">
            <Icon name="journal" />
            <div>
              <small>REFLECTION PROMPT</small>
              <h3>Where do you wish it felt safer to say “not right now”?</h3>
              <Button onClick={() => setPage("reflection")} icon="arrow">
                Reflect in your journal
              </Button>
            </div>
          </div>
        </article>
      </div>
    );
  return (
    <div className="page">
      <PageHeader
        eyebrow="Psychology, made human"
        title="Discover yourself with curiosity."
        text="Accessible ideas to help you understand patterns—not put yourself in a box."
      />
      <div className="library-tools">
        <label className="search">
          <Icon name="search" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search a topic..."
          />
        </label>
        <div className="filter-row">
          {["All topics", "Self-awareness", "Relationships", "Wellbeing", "Growth"].map((c) => (
            <Tag key={c} active={category === c} onClick={() => setCategory(c)}>
              {c}
            </Tag>
          ))}
        </div>
      </div>
      <div className="topic-grid">
        {shown.map((topic, i) => (
          <article key={topic.title} className={`topic-card topic-tone-${i % 4}`}>
            <div className="topic-art">
              <Icon name={topic.icon} size={29} />
            </div>
            <span>
              {topic.category} · {topic.time}
            </span>
            <h2>{topic.title}</h2>
            <p>{topic.text}</p>
            <button onClick={() => setArticle(topic)}>
              Read article <Icon name="arrow" />
            </button>
          </article>
        ))}
      </div>
      {shown.length === 0 && (
        <div className="empty-state">
          <Icon name="search" size={32} />
          <h3>No topics found</h3>
          <p>Try a different word or browse all topics.</p>
          <Button
            variant="secondary"
            onClick={() => {
              setSearch("");
              setCategory("All topics");
            }}
          >
            Clear filters
          </Button>
        </div>
      )}
    </div>
  );
}
