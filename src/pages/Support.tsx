import { useState } from "react";
import { SupportScript } from "./SupportScript";
import { Icon } from "../components/Icon";
import { Kicker, PageHeader } from "../components/ui";
import { hrefFor, navigate } from "../lib/router";

export function Support() {
  const [scriptOpen, setScriptOpen] = useState(false);
  return (
    <div className="page">
      <PageHeader
        eyebrow="You deserve human support"
        title="Find Support"
        text="Clear steps for finding professional help and verified crisis resources in India."
      />
      <div className="emergency-banner">
        <Icon name="heart" size={30} />
        <div>
          <h2>If you or someone else is in immediate danger</h2>
          <p>
            Call India’s national emergency number <b>112</b> or go to the nearest hospital
            emergency department. MANASIKA is not an emergency response service.
          </p>
        </div>
        <a href="tel:112" className="btn btn-primary">
          Call 112
        </a>
      </div>
      <div className="support-grid">
        <article>
          <span>
            <Icon name="chat" />
          </span>
          <small>24/7 MENTAL HEALTH SUPPORT</small>
          <h2>Tele-MANAS</h2>
          <p>
            Government of India’s national tele-mental health service, offering counselling and
            connections to care.
          </p>
          <a href="tel:14416">
            Call 14416 <Icon name="arrow" />
          </a>
          <small>Also available: 1-800-891-4416</small>
        </article>
        <article>
          <span>
            <Icon name="heart" />
          </span>
          <small>SUICIDE & CRISIS SUPPORT</small>
          <h2>KIRAN</h2>
          <p>National mental health rehabilitation helpline from the Government of India.</p>
          <a href="tel:18005990019">
            Call 1800-599-0019 <Icon name="arrow" />
          </a>
          <small>Availability may vary; call 112 in immediate danger.</small>
        </article>
        <article>
          <span>
            <Icon name="student" />
          </span>
          <small>ON CAMPUS</small>
          <h2>Your college counsellor</h2>
          <p>
            Many campuses offer confidential counselling or student wellness services. Ask student
            affairs or your campus health centre.
          </p>
          <button type="button" onClick={() => setScriptOpen(true)}>
            Plan what to say <Icon name="arrow" />
          </button>
        </article>
      </div>
      <section className="seeking-help">
        <div>
          <Kicker>Taking the first step</Kicker>
          <h2>What can I say when I ask for help?</h2>
          <p>You do not need the perfect words. You can begin simply:</p>
        </div>
        <blockquote>
          “I haven’t been feeling like myself, and it’s affecting my daily life. I’d like to speak
          with a mental health professional.”
        </blockquote>
        <div className="help-steps">
          {[
            "Check credentials and professional registration.",
            "Ask about confidentiality and fees.",
            "It is okay to try another professional if the fit is not right.",
          ].map((x, i) => (
            <p key={x}>
              <span>{i + 1}</span>
              {x}
            </p>
          ))}
        </div>
      </section>
      <section className="support-contact-card">
        <span className="card-icon"><Icon name="heart" /></span>
        <div><Kicker>A note to our team</Kicker><h2>Something on your mind?</h2><p>Questions, ideas, or a kind word—we’d love to hear from you.</p></div>
        <a className="btn btn-secondary" href={hrefFor("contact")} onClick={(event) => { event.preventDefault(); navigate("contact"); }}>Contact Us <Icon name="arrow" size={16} /></a>
      </section>
      {scriptOpen && <SupportScript close={() => setScriptOpen(false)} />}
    </div>
  );
}
