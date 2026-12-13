import { useState } from "react";
import { Icon } from "../components/Icon";
import { Button, PageHeader } from "../components/ui";
import { getCompanionDatasetReply } from "../services/companionDataset";
import { type IconName, type Page, type UserProfile } from "../types";

export function Companion({ setPage, profile }: { setPage: (p: Page) => void; profile: UserProfile }) {
  const [messages, setMessages] = useState<{ id: string; from: "ai" | "user"; text: string }[]>([
    {
      id: "welcome",
      from: "ai",
      text: `Hi${profile.name ? ` ${profile.name}` : ""}. I’m here to help you think things through—not to judge or diagnose. Share what feels present, and I’ll respond directly and with care.`,
    },
  ]);
  const [text, setText] = useState("");
  const formatInline = (value: string) => value.split(/(\*\*[^*]+\*\*|==[^=]+==|\*[^*\n]+\*|`[^`]+`)/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("==") && part.endsWith("==")) return <mark key={index}>{part.slice(2, -2)}</mark>;
    if (part.startsWith("*") && part.endsWith("*")) return <em key={index}>{part.slice(1, -1)}</em>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={index}>{part.slice(1, -1)}</code>;
    return part;
  });
  const renderCompanionText = (value: string) => {
    const blocks: { type: "paragraph" | "heading" | "ul" | "ol"; lines: string[] }[] = [];
    let current: { type: "paragraph" | "heading" | "ul" | "ol"; lines: string[] } | null = null;
    const push = () => { if (current?.lines.length) blocks.push(current); current = null; };
    for (const rawLine of value.replace(/\r/g, "").split("\n")) {
      const line = rawLine.trim();
      if (!line) { push(); continue; }
      const heading = line.match(/^#{1,3}\s+(.+)$/);
      const unordered = line.match(/^[-*•]\s+(.+)$/);
      const ordered = line.match(/^\d+[.)]\s+(.+)$/);
      const type = heading ? "heading" : unordered ? "ul" : ordered ? "ol" : "paragraph";
      const content = heading?.[1] ?? unordered?.[1] ?? ordered?.[1] ?? line;
      if (!current || current.type !== type || type === "heading") push();
      current ??= { type, lines: [] };
      current.lines.push(content);
    }
    push();
    return blocks.map((block, index) => {
      if (block.type === "heading") return <h4 key={index}>{formatInline(block.lines[0])}</h4>;
      if (block.type === "ul" || block.type === "ol") {
        const List = block.type === "ul" ? "ul" : "ol";
        return <List key={index}>{block.lines.map((line, lineIndex) => <li key={lineIndex}>{formatInline(line)}</li>)}</List>;
      }
      return <p key={index}>{formatInline(block.lines.join(" "))}</p>;
    });
  };
  const send = async (value = text) => {
    const message = value.trim();
    if (!message) return;
    const replyId = crypto.randomUUID();
    setMessages((items) => [
      ...items,
      { id: crypto.randomUUID(), from: "user", text: message },
      { id: replyId, from: "ai", text: "Let me think this through with care…" },
    ]);
    setText("");
    const literatureQuestion = /\b(book|novel|story|stories|character|plot|chapter|literature|fiction|poem|white nights|metamorphosis|dostoevsky|dostoyevsky|kafka|gregor samsa|nastenka|psycholog(?:y|ical)|perception|conditioning|psychometrics|intelligence|personality|heredity|developmental|social psychology|eysenck|textbook)\b/i.test(message)
      && !/\b(i feel|i'm feeling|i am feeling|my anxiety|my depression|my mood|i have anxiety|i have depression|help me cope|what should i do|i am struggling|i'm struggling)\b/i.test(message);
    const fallback = literatureQuestion
      ? "I couldn't retrieve a reliable passage from the literature memory for this question, so I won't invent an answer."
      : "I couldn't find a close match in my support memory, so I won't guess. For now, take one slow exhale, name the main pressure, and choose one small step you can finish in five minutes.";
    const reply = await getCompanionDatasetReply(message).catch(() => null);
    setMessages((items) => items.map((item) => item.id === replyId ? { ...item, text: reply || fallback } : item));
  };
  return (
    <div className="page companion-page">
      <PageHeader
        eyebrow="MANASIKA Companion"
        title="A thoughtful space to talk it through."
        text="This is a simulated prototype assistant. It cannot diagnose, provide therapy, or respond to emergencies."
        action={
          <Button variant="secondary" onClick={() => setPage("support")} icon="heart">
            Professional & crisis support
          </Button>
        }
      />
      <div className="chat-shell">
        <section className="chat-panel">
          <div className="chat-messages">
            {messages.map((m, i) => (
              <div key={m.id || i} className={`message ${m.from}`}>
                <span>{m.from === "ai" ? <Icon name="spark" /> : "A"}</span>
                {m.from === "ai" ? <div className="message-content">{renderCompanionText(m.text)}</div> : <p>{m.text}</p>}
              </div>
            ))}
          </div>
          <div className="quick-prompts">
            {[
              "I feel overwhelmed with college",
              "Help me organize my thoughts",
              "Suggest a calming exercise",
            ].map((q) => (
              <button key={q} onClick={() => send(q)}>
                {q}
              </button>
            ))}
          </div>
          <label className="chat-input">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder="Write what’s on your mind..."
            />
            <button onClick={() => send()} aria-label="Send message">
              <Icon name="arrow" />
            </button>
          </label>
          <small className="chat-disclaimer">
            <Icon name="lock" /> Prototype conversation · Avoid sharing identifying or sensitive
            information
          </small>
        </section>
        <aside className="chat-side">
          <div className="ai-status">
            <span className="ai-orb">
              <Icon name="spark" />
            </span>
            <h3>Here with curiosity</h3>
            <p>Recommendations use only preferences you choose to share.</p>
          </div>
          <h3>Try asking about</h3>
          {[
            ["book", "A psychology concept"],
            ["journal", "A reflection prompt"],
            ["student", "A study-stress plan"],
            ["leaf", "A grounding exercise"],
          ].map((x) => (
            <button key={x[1]} onClick={() => send(`Help me with ${x[1].toLowerCase()}`)}>
              <Icon name={x[0] as IconName} />
              {x[1]}
              <Icon name="arrow" />
            </button>
          ))}
          <div className="safety-note">
            <Icon name="heart" />
            <p>
              <b>Need urgent support?</b>
              <br />
              MANASIKA is not an emergency service.
            </p>
            <button onClick={() => setPage("support")}>Find verified help</button>
          </div>
        </aside>
      </div>
    </div>
  );
}
