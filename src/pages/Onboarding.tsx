import { useState } from "react";
import { Icon } from "../components/Icon";
import { Button, Kicker, Logo, Tag } from "../components/ui";
import { type UserProfile } from "../types";

export function Onboarding({ finish }: { finish: (profile: UserProfile) => void }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [likes, setLikes] = useState<string[]>([]);
  const [dislikes, setDislikes] = useState<string[]>([]);
  const [insightsEnabled, setInsightsEnabled] = useState(false);
  const steps = [
    <div className="onboard-step" key="welcome">
      <span className="onboard-symbol">
        <Icon name="leaf" size={34} />
      </span>
      <Kicker>Welcome to MANASIKA</Kicker>
      <h1>This is your space.</h1>
      <p>
        You can take things at your own pace. Everything here is optional, private, and yours to
        shape.
      </p>
      <label className="field">
        <span>
          What should we call you? <small>Optional</small>
        </span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your preferred name"
        />
      </label>
    </div>,
    <div className="onboard-step" key="support">
      <Kicker>A little about you</Kicker>
      <h1>Where would support feel helpful?</h1>
      <p>Choose as many as you like. You can change these anytime.</p>
      <div className="choice-grid">
        {[
          "Academic pressure",
          "Confidence & overthinking",
          "Relationships",
          "Family expectations",
          "Rest & sleep",
          "Future uncertainty",
        ].map((x) => (
          <Tag
            key={x}
            active={selected.includes(x)}
            onClick={() =>
              setSelected((s) => (s.includes(x) ? s.filter((v) => v !== x) : [...s, x]))
            }
          >
            {x}
          </Tag>
        ))}
      </div>
    </div>,
    <div className="onboard-step" key="preferences">
      <Kicker>Your preferences · all optional</Kicker>
      <h1>What feels like you?</h1>
      <p>Choose things you enjoy and things you would rather not see in suggestions.</p>
      <div className="preference-columns">
        <div><b>I enjoy</b><div className="tag-wrap">{["Writing", "Music", "Art", "Nature", "Movement", "Quiet time", "Friends", "Learning"].map((x) => <Tag key={x} active={likes.includes(x)} onClick={() => setLikes((items) => items.includes(x) ? items.filter((v) => v !== x) : [...items, x])}>{x}</Tag>)}</div></div>
        <div><b>I prefer to avoid</b><div className="tag-wrap">{["Breathing exercises", "Astrology", "Group sharing", "Notifications", "Long writing", "Motivational quotes"].map((x) => <Tag key={x} active={dislikes.includes(x)} onClick={() => setDislikes((items) => items.includes(x) ? items.filter((v) => v !== x) : [...items, x])}>{x}</Tag>)}</div></div>
      </div>
      <label className="setting-row onboarding-insights">
        <span><b>Show me a private activity summary</b><small>Uses only the sections you visit and check-ins you save on this device. No typing or message content is analyzed.</small></span>
        <span className="switch"><input type="checkbox" checked={insightsEnabled} onChange={(event) => setInsightsEnabled(event.target.checked)} /><i /></span>
      </label>
    </div>,
    <div className="onboard-step complete" key="complete">
      <span className="onboard-symbol success">
        <Icon name="check" size={34} />
      </span>
      <Kicker>You’re all set{name ? `, ${name}` : ""}</Kicker>
      <h1>Your journey begins with understanding yourself.</h1>
      <p>
        There is no right place to begin. Check in with your mood, explore a topic, or simply take a
        breath.
      </p>
    </div>,
  ];
  return (
    <div className="onboarding">
      <div className="onboard-aside">
        <Logo onClick={() => {}} />
        <div>
          <span className="quote-mark">“</span>
          <blockquote>
            Your feelings are information—not instructions, not flaws, and never your whole story.
          </blockquote>
        </div>
        <small>
          <Icon name="lock" /> Your answers stay private
        </small>
      </div>
      <main className="onboard-main">
        <div className="onboard-progress">
          <span>
            Step {step + 1} of {steps.length}
          </span>
          <div>
            {steps.map((_, i) => (
              <i key={i} className={i <= step ? "done" : ""} />
            ))}
          </div>
        </div>
        {steps[step]}
        <div className="onboard-actions">
          {step < steps.length - 1 ? (
            <button className="text-btn" onClick={() => setStep(step + 1)}>
              Skip for now
            </button>
          ) : (
            <span />
          )}
          <div>
            {step > 0 && (
              <Button variant="ghost" onClick={() => setStep(step - 1)}>
                Back
              </Button>
            )}
            <Button
              onClick={() =>
                step === steps.length - 1
                  ? finish({ name: name.trim(), likes, dislikes, supportGoals: selected, insightsEnabled })
                  : setStep(step + 1)
              }
              icon={step === steps.length - 1 ? "home" : "arrow"}
            >
              {step === steps.length - 1 ? "Enter my space" : "Continue"}
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
