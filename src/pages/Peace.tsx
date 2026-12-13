import { useEffect, useRef, useState } from "react";
import { Icon } from "../components/Icon";
import { Button, Kicker, PageHeader, Tag } from "../components/ui";
import { type GuidedSession, guidedSessions, totalSeconds } from "../data/practices";
import { formatClock, playChime, usePracticeClock } from "../lib/practice";
import { useSavedState } from "../lib/storage";

type Exercise = "breathing" | "grounding" | GuidedSession["id"];

/** Box breathing: four 4-second phases. The circle and the words are driven by the same clock. */
const breathPhases = [
  { label: "Breathe in", scale: 1.32 },
  { label: "Hold gently", scale: 1.32 },
  { label: "Breathe out", scale: 0.82 },
  { label: "Rest", scale: 0.82 },
];
const PHASE_SECONDS = 4;

const senses = [
  "Notice five things you can see.",
  "Notice four things you can feel.",
  "Notice three things you can hear.",
  "Notice two things you can smell.",
  "Notice one thing you can taste.",
];

export function Peace() {
  const [exercise, setExercise] = useState<Exercise>("breathing");
  const [sound, setSound] = useSavedState("manasika.peace.sound.v1", false);
  const session = guidedSessions.find((item) => item.id === exercise);

  return (
    <div className="page peace-page">
      <PageHeader
        eyebrow="A pause belongs here"
        title="Peace Corner"
        text="Nothing to achieve. Choose a small practice and let this moment be enough."
        action={
          <button className={`sound-control ${sound ? "on" : ""}`} type="button" aria-pressed={sound} onClick={() => { setSound(!sound); if (!sound) playChime(); }}>
            <Icon name="play" /> Sound cues {sound ? "on" : "off"}
          </button>
        }
      />
      <div className="peace-tabs" role="tablist" aria-label="Practices">
        <Tag active={exercise === "breathing"} onClick={() => setExercise("breathing")}>Guided breathing</Tag>
        <Tag active={exercise === "grounding"} onClick={() => setExercise("grounding")}>5–4–3–2–1 grounding</Tag>
        <Tag active={exercise === "body-scan"} onClick={() => setExercise("body-scan")}>Body scan</Tag>
      </div>
      <section className="practice-stage" key={exercise}>
        {exercise === "breathing" && <Breathing sound={sound} />}
        {exercise === "grounding" && <Grounding sound={sound} />}
        {session && <Guided session={session} sound={sound} />}
      </section>
      <div className="peace-library">
        <div className="section-heading">
          <div>
            <Kicker>More ways to rest</Kicker>
            <h2>Choose what feels kind today</h2>
          </div>
        </div>
        <div>
          {guidedSessions.filter((item) => item.id !== "body-scan").map((item) => (
            <button key={item.id} type="button" aria-pressed={exercise === item.id} onClick={() => { setExercise(item.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
              <span><Icon name={item.icon} /></span>
              <div>
                <h3>{item.title}</h3>
                <p>{Math.round(totalSeconds(item) / 60)} min · {item.summary}</p>
              </div>
              <Icon name="arrow" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function Breathing({ sound }: { sound: boolean }) {
  const [minutes, setMinutes] = useState(3);
  const clock = usePracticeClock(minutes * 60);
  const phaseIndex = Math.floor(clock.elapsed / PHASE_SECONDS) % breathPhases.length;
  const phase = clock.finished ? { label: "Well done", scale: 1 } : clock.elapsed === 0 && !clock.running ? { label: "Ready", scale: 1 } : breathPhases[phaseIndex];
  const lastPhase = useRef(-1);
  useEffect(() => {
    if (!clock.running) return;
    if (sound && phaseIndex !== lastPhase.current && (phaseIndex === 0 || phaseIndex === 2)) playChime();
    lastPhase.current = phaseIndex;
  }, [phaseIndex, clock.running, sound]);
  useEffect(() => { if (clock.finished && sound) playChime("end"); }, [clock.finished, sound]);

  return (
    <>
      <div className={`breathing-orb ${clock.running ? "running" : ""}`} style={{ "--breath-scale": phase.scale, "--breath-seconds": `${PHASE_SECONDS}s` } as React.CSSProperties}>
        <span>
          <i />
          <b aria-live="polite">{phase.label}</b>
          <small>{formatClock(clock.elapsed)} of {minutes}:00</small>
        </span>
      </div>
      <div className="practice-copy">
        <Kicker>{minutes} minute reset · box breathing</Kicker>
        <h2>Come back to your breath.</h2>
        <p>The circle grows as you breathe in for four, stays as you hold for four, and settles as you breathe out for four. Follow what feels comfortable — no need to force it.</p>
        <div className="duration-row">
          <span>Duration</span>
          {[1, 3, 5].map((value) => (
            <Tag key={value} active={minutes === value} onClick={() => { setMinutes(value); clock.reset(); }}>{value} min</Tag>
          ))}
        </div>
        <div className="practice-actions">
          <Button onClick={clock.running ? clock.pause : clock.start} icon={clock.running ? undefined : "play"}>
            {clock.running ? "Pause" : clock.finished ? "Begin again" : clock.elapsed ? "Resume" : "Begin breathing"}
          </Button>
          {clock.elapsed > 0 && !clock.running && !clock.finished && <Button variant="ghost" onClick={clock.reset}>Restart</Button>}
        </div>
      </div>
    </>
  );
}

function Grounding({ sound }: { sound: boolean }) {
  const [step, setStep] = useState(0);
  const done = step >= senses.length;
  const next = () => {
    if (sound) playChime(step === senses.length - 1 ? "end" : "soft");
    setStep((value) => value + 1);
  };
  return (
    <>
      <div className="ground-visual">
        <span>{done ? "✓" : 5 - step}</span>
        <small>{done ? "complete" : "senses"}</small>
      </div>
      <div className="practice-copy">
        <Kicker>5–4–3–2–1 grounding</Kicker>
        <h2 aria-live="polite">{done ? "You’re here, in this moment." : senses[step]}</h2>
        <p>{done ? "Notice how your body feels now compared with a few minutes ago." : "Take your time. Name each one silently or aloud. Ordinary things count."}</p>
        <div className="step-dots" aria-hidden="true">
          {senses.map((sense, index) => <i key={sense} className={index <= step ? "active" : ""} />)}
        </div>
        <Button onClick={done ? () => setStep(0) : next} icon="arrow">
          {done ? "Start again" : step === senses.length - 1 ? "Complete practice" : "Next sense"}
        </Button>
      </div>
    </>
  );
}

/** Which step is showing after `elapsed` seconds. */
function stepAt(session: GuidedSession, elapsed: number) {
  let end = 0;
  for (let index = 0; index < session.steps.length; index += 1) {
    end += session.steps[index].seconds;
    if (elapsed < end) return index;
  }
  return session.steps.length - 1;
}

function Guided({ session, sound }: { session: GuidedSession; sound: boolean }) {
  const total = totalSeconds(session);
  const clock = usePracticeClock(total);
  const stepIndex = stepAt(session, clock.elapsed);
  const lastStep = useRef(0);
  useEffect(() => {
    if (clock.running && sound && stepIndex !== lastStep.current) playChime();
    lastStep.current = stepIndex;
  }, [stepIndex, clock.running, sound]);
  useEffect(() => { if (clock.finished && sound) playChime("end"); }, [clock.finished, sound]);
  const started = clock.elapsed > 0;

  return (
    <>
      <div className="mindful-visual" data-running={clock.running}>
        <Icon name={session.icon} size={64} />
        <svg className="mindful-progress" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="46" />
          <circle cx="50" cy="50" r="46" style={{ strokeDashoffset: 289 - (289 * clock.elapsed) / total }} />
        </svg>
      </div>
      <div className="practice-copy">
        <Kicker>{session.title} · {Math.round(total / 60)} min</Kicker>
        <h2 aria-live="polite">{clock.finished ? "Take a moment before you move on." : started ? session.steps[stepIndex].text : session.summary}</h2>
        <p>{clock.finished ? "Well done for making space for this." : started ? `Step ${stepIndex + 1} of ${session.steps.length} · ${formatClock(total - clock.elapsed)} left` : "Read each step as it appears, at your own pace. You can pause any time."}</p>
        <div className="practice-progress" aria-hidden="true"><i style={{ width: `${(clock.elapsed / total) * 100}%` }} /></div>
        <div className="practice-actions">
          <Button onClick={clock.running ? clock.pause : clock.start} icon={clock.running ? undefined : "play"}>
            {clock.running ? "Pause" : clock.finished ? "Begin again" : started ? "Resume" : "Start guided practice"}
          </Button>
          {started && !clock.running && !clock.finished && <Button variant="ghost" onClick={clock.reset}>Restart</Button>}
        </div>
      </div>
    </>
  );
}
