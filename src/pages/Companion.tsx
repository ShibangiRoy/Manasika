import { useEffect, useId, useRef, useState } from "react";
import { useFeedback } from "../components/Feedback";
import { Icon } from "../components/Icon";
import { RichText } from "../components/RichText";
import { Button, PageHeader } from "../components/ui";
import { translate, useT } from "../lib/i18n";
import { type CompanionReply, getCompanionReply } from "../services/companionDataset";
import { type CompanionTurn } from "../services/creativeMediaApi";
import { type IconName, type Page, type UserProfile } from "../types";

type Message = {
  id: string;
  from: "ai" | "user";
  text: string;
  status?: "pending" | CompanionReply["kind"];
  /** For a rate-limited reply: the user message to send again. */
  retry?: string;
};

const STORAGE_KEY = "manasika.companion.chat.v1";
const HISTORY_TURNS = 8;

const starters = [
  "I feel overwhelmed with college and don’t know where to start",
  "Help me plan a calmer study week",
  "Guide me through a two-minute breathing exercise",
  "What’s the difference between stress and anxiety?",
];

const topics: [IconName, string, string][] = [
  ["book", "Understand a feeling", "Can you help me understand why I feel anxious before exams?"],
  ["journal", "Get a reflection prompt", "Give me one gentle reflection prompt for tonight."],
  ["student", "Make a study-stress plan", "Help me make a realistic plan for a stressful week of deadlines."],
  ["leaf", "Try a grounding exercise", "Walk me through a short grounding exercise I can do at my desk."],
];

function welcome(profile: UserProfile): Message {
  return {
    id: "welcome",
    from: "ai",
    text: welcomeText(profile),
  };
}

/** The greeting follows the current language (it is re-rendered, not stored text). */
function welcomeText(profile: UserProfile) {
  const intro = profile.name ? translate("Hi {name}.", { name: profile.name }) : translate("Hi.");
  return `${intro} ${translate("I’m here to help you think things through — without judging or diagnosing. Share what’s on your mind, and I’ll respond directly and with care.")}`;
}

function loadConversation(profile: UserProfile): Message[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null") as Message[] | null;
    if (Array.isArray(saved) && saved.length) return saved.filter((message) => message.status !== "pending");
  } catch {
    // Storage unavailable (private mode): start fresh.
  }
  return [welcome(profile)];
}

/** Replies that count as conversation context for the next message. */
const contextKinds = new Set<Message["status"]>([undefined, "ok", "safety", "offline", "no-match"]);

export function Companion({ setPage, profile }: { setPage: (p: Page) => void; profile: UserProfile }) {
  const { confirm } = useFeedback();
  const t = useT();
  const [messages, setMessages] = useState<Message[]>(() => loadConversation(profile));
  const [text, setText] = useState("");
  const [waiting, setWaiting] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputId = useId();
  const initial = profile.name.trim().slice(0, 1).toUpperCase() || "Y";

  // Keep the conversation for this browser session, so it survives moving between sections.
  useEffect(() => {
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.filter((message) => message.status !== "pending"))); } catch { /* ignore */ }
  }, [messages]);

  // Follow the newest message.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    // Works on desktop (the list scrolls) and mobile (the page scrolls; scroll-margin clears the composer).
    list.lastElementChild?.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
  }, [messages]);

  const send = async (value = text, base = messages) => {
    const message = value.trim();
    if (!message || waiting) return;
    const history: CompanionTurn[] = base
      .filter((item) => item.id !== "welcome" && contextKinds.has(item.status))
      .slice(-HISTORY_TURNS)
      .map((item) => ({ role: item.from === "user" ? "user" : "assistant", text: item.text }));
    const replyId = crypto.randomUUID();
    setMessages([
      ...base.filter((item) => item.status !== "rate-limited"),
      { id: crypto.randomUUID(), from: "user", text: message },
      { id: replyId, from: "ai", text: "", status: "pending" },
    ]);
    setText("");
    setWaiting(true);
    try {
      const reply = await getCompanionReply(message, history);
      setMessages((items) => items.map((item) => item.id === replyId
        ? { ...item, text: reply.text, status: reply.kind, retry: reply.kind === "rate-limited" ? message : undefined }
        : item));
    } finally {
      setWaiting(false);
    }
  };

  /** Sends a rate-limited message again, replacing the failed exchange. */
  const retry = (failed: Message) => {
    if (!failed.retry) return;
    const index = messages.findIndex((item) => item.id === failed.id);
    void send(failed.retry, messages.filter((_, position) => position !== index && position !== index - 1));
  };

  const newChat = async () => {
    if (messages.length > 1) {
      const ok = await confirm({ title: t("Start a new chat?"), message: t("This conversation will be cleared from this browser."), confirmLabel: t("Start new chat") });
      if (!ok) return;
    }
    setMessages([welcome(profile)]);
    setText("");
  };

  return (
    <div className="page companion-page">
      <PageHeader
        eyebrow={t("AI Companion")}
        title={t("A thoughtful space to talk it through.")}
        text={t("An AI companion for everyday worries and study stress. It can’t diagnose, provide therapy, or help in an emergency.")}
        action={
          <Button variant="secondary" onClick={() => setPage("support")} icon="heart">
            {t("Professional & crisis support")}
          </Button>
        }
      />
      <div className="chat-shell">
        <section className="chat-panel" aria-label={t("Conversation")}>
          <div className="chat-toolbar">
            <span className="chat-toolbar-title"><span className="chat-live-dot" aria-hidden="true" /> {t("Companion")}</span>
            <button type="button" className="chat-new" onClick={() => void newChat()}><Icon name="plus" size={15} /> {t("New chat")}</button>
          </div>
          <div className="chat-messages" ref={listRef} role="log" aria-live="polite" aria-relevant="additions">
            {messages.map((m) => (
              <div key={m.id} className={`message ${m.from}${m.status ? ` is-${m.status}` : ""}`}>
                <span className="message-avatar" aria-hidden="true">{m.from === "ai" ? <Icon name="spark" /> : initial}</span>
                {m.from === "user" ? (
                  <p>{m.text}</p>
                ) : m.status === "pending" ? (
                  <div className="message-content typing" role="status" aria-label={t("Companion is typing")}>
                    <span /><span /><span />
                  </div>
                ) : (
                  <div className="message-content">
                    {m.status === "rate-limited" ? (
                      <div className="message-notice" role="alert">
                        <p>{m.text}</p>
                        <button type="button" onClick={() => retry(m)}>{t("Try again")}</button>
                      </div>
                    ) : (
                      <RichText text={m.id === "welcome" ? welcomeText(profile) : m.text} className="rich-text-inline" />
                    )}
                    {m.status === "offline" && <small className="message-tag"><Icon name="lock" size={12} /> {t("Offline reply from saved support notes")}</small>}
                  </div>
                )}
              </div>
            ))}
          </div>
          {messages.length <= 1 && (
            <div className="quick-prompts">
              {starters.map((q) => (
                <button key={q} type="button" onClick={() => void send(t(q))} disabled={waiting}>{t(q)}</button>
              ))}
            </div>
          )}
          <form className="chat-input" onSubmit={(event) => { event.preventDefault(); void send(); }}>
            <label htmlFor={inputId} className="visually-hidden">{t("Message the Companion")}</label>
            <textarea
              id={inputId}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              placeholder={t("Write what’s on your mind…")}
              maxLength={4000}
              rows={1}
            />
            <button type="submit" aria-label={t("Send message")} disabled={waiting || !text.trim()}>
              <Icon name="arrow" />
            </button>
          </form>
          <small className="chat-disclaimer">
            <Icon name="lock" /> {t("AI replies can be wrong. Avoid sharing names or identifying details. Enter to send · Shift+Enter for a new line.")}
          </small>
        </section>
        <aside className="chat-side">
          <div className="ai-status">
            <span className="ai-orb">
              <Icon name="spark" />
            </span>
            <h3>{t("Here with curiosity")}</h3>
            <p>{t("It remembers this conversation until you start a new chat or close the tab.")}</p>
          </div>
          <h3>{t("Try asking")}</h3>
          {topics.map(([icon, label, prompt]) => (
            <button key={label} type="button" onClick={() => void send(t(prompt))} disabled={waiting}>
              <Icon name={icon} />
              {t(label)}
              <Icon name="arrow" />
            </button>
          ))}
          <div className="safety-note">
            <Icon name="heart" />
            <p>
              <b>{t("Need urgent support?")}</b>
              <br />
              {t("Manasika is not an emergency service.")}
            </p>
            <button type="button" onClick={() => setPage("support")}>{t("Find verified help")}</button>
          </div>
        </aside>
      </div>
    </div>
  );
}
