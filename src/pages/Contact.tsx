import { useId, useState } from "react";
import { useFeedback } from "../components/Feedback";
import { Icon } from "../components/Icon";
import { Button, Kicker, PageHeader, Tag } from "../components/ui";

const CONTACT_EMAIL = "manasika2026@gmail.com";
const topics = ["A question", "An idea", "Something isn’t working", "Partnership"] as const;

/**
 * Contact form. Until accounts and a database are set up, it doesn't pretend to store messages:
 * it opens the visitor's own email app (or Gmail) with the message ready to send.
 */
export function ContactPage() {
  const { toast } = useFeedback();
  const id = useId();
  const [topic, setTopic] = useState<(typeof topics)[number]>(topics[0]);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const subject = `${topic} — Manasika`;
  const body = `${message.trim()}\n\n${name.trim() ? `— ${name.trim()}` : ""}`.trim();
  const ready = message.trim().length >= 10;
  const mailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(CONTACT_EMAIL)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`To: ${CONTACT_EMAIL}\nSubject: ${subject}\n\n${body}`);
      toast({ message: "Message copied. Paste it into any email to " + CONTACT_EMAIL + "." });
    } catch {
      toast({ tone: "error", message: "Couldn’t copy. Select the text and copy it instead." });
    }
  };

  return (
    <div className="page contact-page">
      <PageHeader eyebrow="Contact Manasika" title="A little note can open a new door." text="Share a question, an idea, or what you hope Manasika can become. We’re listening." />
      <section className="contact-card">
        <span className="contact-symbol"><Icon name="chat" size={28} /></span>
        <Kicker>We’d love to hear from you</Kicker>
        <h2>Write to us</h2>
        <form className="contact-form" onSubmit={(event) => { event.preventDefault(); if (ready) window.location.href = mailto; }}>
          <fieldset>
            <legend>What’s it about?</legend>
            <div className="tag-wrap">{topics.map((item) => <Tag key={item} active={topic === item} onClick={() => setTopic(item)}>{item}</Tag>)}</div>
          </fieldset>
          <label className="field" htmlFor={`${id}-name`}>
            <span>Your name <small>Optional</small></span>
            <input id={`${id}-name`} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
          </label>
          <label className="field" htmlFor={`${id}-message`}>
            <span>Message</span>
            <textarea id={`${id}-message`} rows={5} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="What would you like to tell us?" />
          </label>
          <p className="contact-note">This opens your email app with your message ready to send to <b>{CONTACT_EMAIL}</b>. Please don’t include sensitive personal details. If you need urgent support, visit Find Support.</p>
          <div className="contact-actions">
            <Button type="submit" disabled={!ready} icon="arrow">Open in my email app</Button>
            <a className={`btn btn-secondary ${ready ? "" : "is-disabled"}`} href={ready ? gmail : undefined} aria-disabled={!ready} target="_blank" rel="noreferrer">Use Gmail</a>
            <Button variant="ghost" disabled={!ready} onClick={() => void copy()}>Copy message</Button>
          </div>
          {!ready && <small className="contact-hint">Write a few words (10+ characters) to continue.</small>}
        </form>
      </section>
    </div>
  );
}
