import { useEffect, useRef, useState } from "react";
import { Icon } from "../components/Icon";
import { Button, Kicker, Logo, Tag } from "../components/ui";
import { useT } from "../lib/i18n";
import { type UserProfile } from "../types";

export function Onboarding({ finish, onExit }: { finish: (profile: UserProfile) => void; onExit: () => void }) {
  const t = useT();
  const list = (items: string[]) => items.map((item) => t(item)).join(", ").toLowerCase();
  const [step, setStepState] = useState(0);
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const stepRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);
  const setStep = (next: number) => { setDirection(next > step ? "forward" : "back"); setStepState(next); };
  // Move focus to the new step's heading so keyboard and screen-reader users follow along.
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    const heading = stepRef.current?.querySelector<HTMLElement>("h1");
    if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
  }, [step]);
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
      <Kicker>{t("Welcome to MANASIKA")}</Kicker>
      <h1>{t("This is your space.")}</h1>
      <p>
        {t("You can take things at your own pace. Everything here is optional, private, and yours to shape.")}
      </p>
      <label className="field">
        <span>
          {t("What should we call you?")} <small>{t("Optional")}</small>
        </span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") setStep(1); }}
          placeholder={t("Your preferred name")}
          autoComplete="given-name"
        />
      </label>
    </div>,
    <div className="onboard-step" key="support">
      <Kicker>{t("A little about you")}</Kicker>
      <h1>{t("Where would support feel helpful?")}</h1>
      <p>{t("Choose as many as you like. You can change these anytime.")}</p>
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
            {t(x)}
          </Tag>
        ))}
      </div>
    </div>,
    <div className="onboard-step" key="preferences">
      <Kicker>{t("Your preferences · all optional")}</Kicker>
      <h1>{t("What feels like you?")}</h1>
      <p>{t("Choose things you enjoy and things you would rather not see in suggestions.")}</p>
      <div className="preference-columns">
        <div><b>{t("I enjoy")}</b><div className="tag-wrap">{["Writing", "Music", "Art", "Nature", "Movement", "Quiet time", "Friends", "Learning"].map((x) => <Tag key={x} active={likes.includes(x)} onClick={() => setLikes((items) => items.includes(x) ? items.filter((v) => v !== x) : [...items, x])}>{t(x)}</Tag>)}</div></div>
        <div><b>{t("I prefer to avoid")}</b><div className="tag-wrap">{["Breathing exercises", "Astrology", "Group sharing", "Notifications", "Long writing", "Motivational quotes"].map((x) => <Tag key={x} active={dislikes.includes(x)} onClick={() => setDislikes((items) => items.includes(x) ? items.filter((v) => v !== x) : [...items, x])}>{t(x)}</Tag>)}</div></div>
      </div>
      <label className="setting-row onboarding-insights">
        <span><b>{t("Show me a private activity summary")}</b><small>{t("Uses only the check-ins and reflections you save on this device. No typing or message content is analysed.")}</small></span>
        <span className="switch"><input type="checkbox" checked={insightsEnabled} onChange={(event) => setInsightsEnabled(event.target.checked)} /><i /></span>
      </label>
    </div>,
    <div className="onboard-step complete" key="complete">
      <span className="onboard-symbol success">
        <Icon name="check" size={34} />
      </span>
      <Kicker>{name ? t("You’re all set, {name}", { name }) : t("You’re all set")}</Kicker>
      <h1>{t("Your journey begins with understanding yourself.")}</h1>
      <p>
        {t("There is no right place to begin. Check in with your mood, explore a topic, or simply take a breath.")}
      </p>
      {(selected.length > 0 || likes.length > 0 || dislikes.length > 0) && (
        <ul className="onboard-summary">
          {selected.length > 0 && <li><Icon name="heart" size={16} /> <span>{t("We’ll keep these in mind:")} <b>{list(selected)}</b></span></li>}
          {likes.length > 0 && <li><Icon name="spark" size={16} /> <span>{t("You’ll see more ideas around:")} <b>{list(likes)}</b></span></li>}
          {dislikes.length > 0 && <li><Icon name="close" size={16} /> <span>{t("We’ll keep these out of your suggestions:")} <b>{list(dislikes)}</b></span></li>}
        </ul>
      )}
      <small className="onboard-note">{t("You can change all of this later in your preferences.")}</small>
    </div>,
  ];
  return (
    <div className="onboarding">
      <div className="onboard-aside">
        <Logo onClick={onExit} />
        <div>
          <span className="quote-mark">“</span>
          <blockquote>
            {t("Your feelings are information—not instructions, not flaws, and never your whole story.")}
          </blockquote>
        </div>
        <small>
          <Icon name="lock" /> {t("Your answers stay private")}
        </small>
      </div>
      <main className="onboard-main">
        <div className="onboard-mobile-brand"><Logo onClick={onExit} /></div>
        <div className="onboard-progress">
          <span>
            {t("Step {step} of {total}", { step: step + 1, total: steps.length })}
          </span>
          <div role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1} aria-label={t("Onboarding progress")}>
            {steps.map((_, i) => (
              <i key={i} className={i <= step ? "done" : ""} />
            ))}
          </div>
        </div>
        <div className="onboard-stage" ref={stepRef} data-direction={direction} key={step}>
          {steps[step]}
        </div>
        <div className="onboard-actions">
          {step < steps.length - 1 ? (
            <button className="text-btn" onClick={() => setStep(step + 1)}>
              {t("Skip for now")}
            </button>
          ) : (
            <span />
          )}
          <div>
            {step > 0 && (
              <Button variant="ghost" onClick={() => setStep(step - 1)}>
                {t("Back")}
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
              {t(step === steps.length - 1 ? "Enter my space" : "Continue")}
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
