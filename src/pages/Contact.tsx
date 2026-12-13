import { Icon } from "../components/Icon";
import { Kicker, PageHeader } from "../components/ui";
import { contactGmailUrl } from "../data/profile";

export function ContactPage() {
  return <div className="page contact-page"><PageHeader eyebrow="Contact Manasika" title="A little note can open a new door." text="Share a question, an idea, or what you hope Manasika can become. We’re listening."/><section className="contact-card"><span className="contact-symbol"><Icon name="chat" size={28}/></span><Kicker>We’d love to hear from you</Kicker><h2>Let’s keep the conversation kind.</h2><p>Reach the Manasika team by email. We welcome thoughtful feedback, collaboration ideas, and questions about the project.</p><a className="contact-email" href={contactGmailUrl} target="_blank" rel="noreferrer">manasika2026@gmail.com <Icon name="arrow" size={17}/></a><small>Opens a Gmail compose window addressed to the Manasika team.</small></section></div>;
}
