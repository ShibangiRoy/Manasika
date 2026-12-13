import { useEffect, useRef, useState } from "react";
import { useFeedback } from "../components/Feedback";
import { Icon } from "../components/Icon";
import { Button, Tag } from "../components/ui";
import { formatClock, playChime, usePracticeClock } from "../lib/practice";
import { useSavedState } from "../lib/storage";

const plans = { "45 / 10": [45, 10], "25 / 5": [25, 5] } as const;
type Plan = keyof typeof plans;

/** Study/break timer. Ends of blocks chime and, if allowed, show a browser notification. */
export function FocusTimer() {
  const { toast } = useFeedback();
  const [plan, setPlan] = useSavedState<Plan>("manasika.student.focusplan.v1", "45 / 10");
  const [notify, setNotify] = useSavedState("manasika.student.focusnotify.v1", false);
  const [mode, setMode] = useState<"focus" | "break">("focus");
  const minutes = plans[plan]?.[mode === "focus" ? 0 : 1] ?? 45;
  const clock = usePracticeClock(minutes * 60);
  const announced = useRef(false);

  useEffect(() => {
    if (!clock.finished) { announced.current = false; return; }
    if (announced.current) return;
    announced.current = true;
    const message = mode === "focus" ? `Focus block done. Time for a ${plans[plan][1]}-minute break away from the screen.` : "Break’s over. Ready for the next focus block?";
    playChime("end");
    toast({ tone: "info", message });
    if (notify && "Notification" in window && Notification.permission === "granted") {
      try { new Notification("Manasika", { body: message, silent: true }); } catch { /* Some browsers only allow notifications from a service worker. */ }
    }
    setMode(mode === "focus" ? "break" : "focus");
  }, [clock.finished, mode, plan, notify, toast]);

  useEffect(() => { clock.reset(); }, [mode, plan, clock.reset]);

  const toggleNotify = async () => {
    if (notify) { setNotify(false); return; }
    if (!("Notification" in window)) { toast({ tone: "error", message: "This browser doesn’t support notifications. You’ll still hear a chime." }); return; }
    const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
    if (permission === "granted") { setNotify(true); toast({ message: "You’ll get a notification when each block ends." }); }
    else toast({ tone: "error", message: "Notifications are blocked for this site. You can allow them in your browser settings." });
  };

  const remaining = minutes * 60 - clock.elapsed;
  return (
    <div className={`focus-timer mode-${mode}`}>
      <div className="focus-timer-head">
        <Icon name={mode === "focus" ? "student" : "leaf"} />
        <div>
          <b>{mode === "focus" ? "Focus block" : "Break"}</b>
          <p>{mode === "focus" ? "Work on one thing. Your phone can wait." : "Step away from the screen, stretch, drink some water."}</p>
        </div>
      </div>
      <div className="focus-timer-clock" role="timer" aria-live="off" aria-label={`${formatClock(remaining)} remaining`}>{formatClock(remaining)}</div>
      <div className="focus-timer-bar" aria-hidden="true"><i style={{ width: `${(clock.elapsed / (minutes * 60)) * 100}%` }} /></div>
      <div className="focus-timer-actions">
        <Button onClick={clock.running ? clock.pause : clock.start} icon={clock.running ? undefined : "play"}>
          {clock.running ? "Pause" : clock.elapsed > 0 ? "Resume" : mode === "focus" ? "Start focusing" : "Start break"}
        </Button>
        <Button variant="ghost" onClick={() => setMode(mode === "focus" ? "break" : "focus")}>{mode === "focus" ? "Skip to break" : "Skip break"}</Button>
      </div>
      <div className="focus-timer-options">
        <span>Rhythm</span>
        {(Object.keys(plans) as Plan[]).map((value) => <Tag key={value} active={plan === value} onClick={() => setPlan(value)}>{value} min</Tag>)}
        <label className="switch-row">
          <input type="checkbox" role="switch" checked={notify} onChange={() => void toggleNotify()} />
          <span>Notify me</span>
        </label>
      </div>
    </div>
  );
}
