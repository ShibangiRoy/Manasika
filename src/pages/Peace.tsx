import { useEffect, useState } from "react";
import { Icon } from "../components/Icon";
import { Button, Kicker, PageHeader, Tag } from "../components/ui";
import { type IconName } from "../types";

export function Peace() {
  const [exercise, setExercise] = useState<"breathing" | "grounding" | "mindfulness">("breathing");
  const [running, setRunning] = useState(false);
  const [duration, setDuration] = useState(3);
  const [elapsed, setElapsed] = useState(0);
  const [phase, setPhase] = useState("Breathe in");
  const [groundStep, setGroundStep] = useState(0);
  useEffect(() => {
    if (!running) return;
    const phases = ["Breathe in", "Hold gently", "Breathe out", "Rest"];
    if (elapsed >= duration * 60) {
      setRunning(false);
      setPhase("Rest");
      return;
    }
    const id = window.setTimeout(() => {
      const nextSecond = elapsed + 1;
      setElapsed(nextSecond);
      if (nextSecond % 4 === 0) setPhase(phases[Math.floor(nextSecond / 4) % phases.length]);
    }, 1000);
    return () => clearTimeout(id);
  }, [running, elapsed, duration]);
  return (
    <div className="page peace-page">
      <PageHeader
        eyebrow="A pause belongs here"
        title="Peace Corner"
        text="Nothing to achieve. Choose a small practice and let this moment be enough."
        action={
          <button className="sound-control" type="button" disabled title="Audio tracks are not included in this prototype">
            <Icon name="play" /> Audio unavailable
          </button>
        }
      />
      <div className="peace-tabs">
        <Tag active={exercise === "breathing"} onClick={() => { setExercise("breathing"); setRunning(false); setElapsed(0); }}>
          Guided breathing
        </Tag>
        <Tag active={exercise === "grounding"} onClick={() => { setExercise("grounding"); setRunning(false); setElapsed(0); }}>
          5–4–3–2–1 grounding
        </Tag>
        <Tag active={exercise === "mindfulness"} onClick={() => { setExercise("mindfulness"); setRunning(false); setElapsed(0); }}>
          Mindfulness
        </Tag>
      </div>
      <section className="practice-stage">
        {exercise === "breathing" && (
          <>
            <div className={`breathing-orb ${running ? "running" : ""}`}>
              <span>
                <i />
                <b>{phase}</b>
                <small>{`${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")} elapsed`}</small>
              </span>
            </div>
            <div className="practice-copy">
              <Kicker>{duration} minute reset</Kicker>
              <h2>Come back to your breath.</h2>
              <p>
                Let the circle guide you. There’s no need to force a deep breath—just follow what
                feels comfortable.
              </p>
              <div className="duration-row">
                <span>Duration</span>
                {["1 min", "3 min", "5 min"].map((d, i) => (
                  <Tag key={d} active={duration === [1, 3, 5][i]} onClick={() => { setDuration([1, 3, 5][i]); setElapsed(0); setRunning(false); }}>
                    {d}
                  </Tag>
                ))}
              </div>
              <Button onClick={() => { if (running) setRunning(false); else { if (elapsed >= duration * 60) { setElapsed(0); setPhase("Breathe in"); } setRunning(true); } }} icon={running ? undefined : "play"}>
                {running ? "Pause practice" : elapsed >= duration * 60 ? "Begin again" : elapsed ? "Resume practice" : "Begin breathing"}
              </Button>
            </div>
          </>
        )}
        {exercise === "grounding" && (
          <>
            <div className="ground-visual">
              <span>{5 - groundStep}</span>
              <small>senses</small>
            </div>
            <div className="practice-copy">
              <Kicker>5–4–3–2–1 grounding</Kicker>
              <h2>
                {
                  [
                    "Notice five things you can see.",
                    "Notice four things you can feel.",
                    "Notice three things you can hear.",
                    "Notice two things you can smell.",
                    "Notice one thing you can taste.",
                  ][groundStep]
                }
              </h2>
              <p>Take your time. Name each one silently or aloud. Ordinary things count.</p>
              <div className="step-dots">
                {[0, 1, 2, 3, 4].map((i) => (
                  <i key={i} className={i <= groundStep ? "active" : ""} />
                ))}
              </div>
              <Button onClick={() => setGroundStep((groundStep + 1) % 5)} icon="arrow">
                {groundStep === 4 ? "Complete practice" : "Next sense"}
              </Button>
            </div>
          </>
        )}
        {exercise === "mindfulness" && (
          <>
            <div className="mindful-visual">
              <Icon name="leaf" size={64} />
            </div>
            <div className="practice-copy">
              <Kicker>Body awareness · 5 min</Kicker>
              <h2>Notice where you’re holding effort.</h2>
              <p>
                A quiet, audio-free body scan for your jaw, shoulders, hands, and breath. Audio
                never starts automatically.
              </p>
              <Button icon="play" onClick={() => setRunning(!running)}>
                {running ? "Pause guided practice" : "Start guided practice"}
              </Button>
            </div>
          </>
        )}
      </section>
      <div className="peace-library">
        <div className="section-heading">
          <div>
            <Kicker>More ways to rest</Kicker>
            <h2>Choose what feels kind today</h2>
          </div>
        </div>
        <div>
          {[
            ["moon", "Bedtime wind-down", "8 min"],
            ["heart", "Supportive self-talk", "3 min"],
            ["play", "Sufi-inspired calm", "12 min"],
            ["spark", "Gentle countdown", "5 min"],
          ].map((x) => (
            <button
              key={x[1]}
              onClick={() => { const next: "breathing" | "grounding" | "mindfulness" = x[1] === "Bedtime wind-down" ? "mindfulness" : x[1] === "Supportive self-talk" ? "grounding" : "breathing"; setExercise(next); setRunning(false); document.querySelector(".practice-stage")?.scrollIntoView({ behavior: "smooth" }); }}
            >
              <span>
                <Icon name={x[0] as IconName} />
              </span>
              <div>
                <h3>{x[1]}</h3>
                <p>{x[2]} · Audio optional</p>
              </div>
              <Icon name="play" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
