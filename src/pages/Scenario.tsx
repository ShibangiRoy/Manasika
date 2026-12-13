import { useState } from "react";
import { Icon } from "../components/Icon";
import { Button, Kicker, PageHeader, Tag } from "../components/ui";

export function Scenario() {
  const [step, setStep] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const responses = [
    "“I understand this matters to you, and I need time to decide what feels right for me.”",
    "Agree immediately to avoid disappointing them.",
    "Leave the conversation without saying anything.",
    "Tell them they never understand you.",
  ];
  return (
    <div className="page scenario-page">
      <PageHeader
        eyebrow="Practice before the moment"
        title="Scenario Simulator"
        text="Explore different responses to real student-life situations—without labels or right-answer pressure."
      />
      <div className="scenario-progress">
        <span>Scenario {step + 1} of 4</span>
        <div>
          {[0, 1, 2, 3].map((i) => (
            <i key={i} className={i <= step ? "active" : ""} />
          ))}
        </div>
      </div>
      <section className="scenario-card">
        <div className="scenario-context">
          <span>FAMILY EXPECTATIONS</span>
          <h2>“Choosing a different career means disappointing the family.”</h2>
          <p>
            You’ve been preparing for a placement your family prefers, but you’re increasingly drawn
            to a different path. When you mention it, the conversation becomes emotional.
          </p>
        </div>
        <div className="scenario-question">
          <Kicker>How might you respond?</Kicker>
          <div>
            {responses.map((r, i) => (
              <button
                key={r}
                className={choice === i ? "selected" : ""}
                onClick={() => setChoice(i)}
              >
                <span>{String.fromCharCode(65 + i)}</span>
                <p>{r}</p>
                {choice === i && <Icon name="check" />}
              </button>
            ))}
          </div>
        </div>
        {choice !== null && (
          <div className="scenario-feedback">
            <div>
              <Icon name="spark" />
              <span>
                <small>A POSSIBLE LENS</small>
                <h3>This response may create space for both care and autonomy.</h3>
              </span>
            </div>
            <p>
              Family expectations can make independence feel like rejection. A calm “both-and”
              response acknowledges the relationship without abandoning your own decision-making.
            </p>
            <div className="concept-row">
              <Tag>Emotional boundaries</Tag>
              <Tag>Assertive communication</Tag>
              <Tag>Autonomy</Tag>
            </div>
            <div className="feedback-prompt">
              <Icon name="journal" />
              <p>
                <b>Reflect:</b> What would make it feel safer to express a decision that matters to
                you?
              </p>
            </div>
          </div>
        )}
        <div className="scenario-footer">
          <button
            className="text-btn"
            onClick={() => {
              setChoice(null);
              setStep((step + 1) % 4);
            }}
          >
            Try another scenario
          </button>
          <Button
            onClick={() => {
              setChoice(null);
              setStep(Math.min(3, step + 1));
            }}
            disabled={choice === null}
            icon="arrow"
          >
            Continue
          </Button>
        </div>
      </section>
    </div>
  );
}
