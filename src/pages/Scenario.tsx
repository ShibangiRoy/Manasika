import { useState } from "react";
import { Icon } from "../components/Icon";
import { Button, Kicker, PageHeader, Tag } from "../components/ui";
import { approachLabel, scenarios } from "../data/scenarios";

export function Scenario() {
  const [step, setStep] = useState(0);
  const [choices, setChoices] = useState<(number | null)[]>(() => scenarios.map(() => null));
  const finished = step >= scenarios.length;
  const scenario = scenarios[Math.min(step, scenarios.length - 1)];
  const choice = choices[step] ?? null;
  const picked = choice === null ? null : scenario.options[choice];

  const choose = (index: number) => setChoices((current) => current.map((value, position) => (position === step ? index : value)));
  const restart = () => { setChoices(scenarios.map(() => null)); setStep(0); };

  return (
    <div className="page scenario-page">
      <PageHeader
        eyebrow="Practice before the moment"
        title="Scenario Simulator"
        text="Explore different responses to real student-life situations — without labels or right-answer pressure."
      />
      <div className="scenario-progress" aria-label={`Scenario ${Math.min(step + 1, scenarios.length)} of ${scenarios.length}`}>
        <span>{finished ? "All scenarios explored" : `Scenario ${step + 1} of ${scenarios.length}`}</span>
        <div>
          {scenarios.map((item, index) => (
            <i key={item.id} className={index <= step ? "active" : ""} />
          ))}
        </div>
      </div>

      {finished ? (
        <section className="scenario-card scenario-summary">
          <div className="scenario-context">
            <span>Your reflections</span>
            <h2>You practised {choices.filter((value) => value !== null).length} different moments.</h2>
            <p>There’s no score here. Notice which kinds of responses came most naturally — and which you might like to try next time.</p>
          </div>
          <ol className="scenario-recap">
            {scenarios.map((item, index) => {
              const chosen = choices[index];
              const option = chosen === null ? null : item.options[chosen];
              return (
                <li key={item.id}>
                  <small>{item.category}</small>
                  <b>{option ? option.lens : "Skipped"}</b>
                  {option && <span className={`approach approach-${option.approach}`}>{approachLabel[option.approach]}</span>}
                </li>
              );
            })}
          </ol>
          <div className="scenario-footer">
            <Button onClick={restart} icon="arrow">Start again</Button>
          </div>
        </section>
      ) : (
        <section className="scenario-card" key={scenario.id}>
          <div className="scenario-context">
            <span>{scenario.category}</span>
            <h2>{scenario.title}</h2>
            <p>{scenario.context}</p>
          </div>
          <div className="scenario-question">
            <Kicker>How might you respond?</Kicker>
            <div role="radiogroup" aria-label="Possible responses">
              {scenario.options.map((option, index) => (
                <button key={option.text} type="button" role="radio" aria-checked={choice === index} className={choice === index ? "selected" : ""} onClick={() => choose(index)}>
                  <span>{String.fromCharCode(65 + index)}</span>
                  <p>{option.text}</p>
                  {choice === index && <Icon name="check" />}
                </button>
              ))}
            </div>
          </div>
          {picked && (
            <div className={`scenario-feedback approach-${picked.approach}`} role="status" key={choice}>
              <div>
                <Icon name="spark" />
                <span>
                  <small>A possible lens · {approachLabel[picked.approach]}</small>
                  <h3>{picked.lens}</h3>
                </span>
              </div>
              <p>{picked.feedback}</p>
              <div className="concept-row">
                {scenario.concepts.map((concept) => <Tag key={concept}>{concept}</Tag>)}
              </div>
              <div className="feedback-prompt">
                <Icon name="journal" />
                <p><b>Reflect:</b> {scenario.reflect}</p>
              </div>
            </div>
          )}
          <div className="scenario-footer">
            <button type="button" className="text-btn" onClick={() => setStep((current) => current + 1)}>
              {step === scenarios.length - 1 ? "Skip to summary" : "Skip this one"}
            </button>
            <div className="scenario-footer-actions">
              {step > 0 && <Button variant="ghost" onClick={() => setStep((current) => current - 1)}>Back</Button>}
              <Button onClick={() => setStep((current) => current + 1)} disabled={choice === null} icon="arrow">
                {step === scenarios.length - 1 ? "See summary" : "Next scenario"}
              </Button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
