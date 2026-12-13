import { useCallback, useEffect, useRef, useState } from "react";

/**
 * A pausable practice clock. Uses wall-clock time (not counting ticks), so it stays accurate
 * when the tab is slow or in the background. `elapsed` is in seconds.
 */
export function usePracticeClock(totalSeconds: number) {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const startedAt = useRef(0);
  const offset = useRef(0);

  useEffect(() => {
    if (!running) return;
    startedAt.current = Date.now();
    const id = window.setInterval(() => {
      const next = offset.current + (Date.now() - startedAt.current) / 1000;
      if (next >= totalSeconds) {
        offset.current = totalSeconds;
        setElapsed(totalSeconds);
        setRunning(false);
      } else {
        setElapsed(next);
      }
    }, 200);
    return () => {
      window.clearInterval(id);
      offset.current += (Date.now() - startedAt.current) / 1000;
    };
  }, [running, totalSeconds]);

  const reset = useCallback(() => { setRunning(false); offset.current = 0; setElapsed(0); }, []);
  const start = useCallback(() => {
    if (offset.current >= totalSeconds) { offset.current = 0; setElapsed(0); }
    setRunning(true);
  }, [totalSeconds]);
  const pause = useCallback(() => setRunning(false), []);
  return { elapsed, running, finished: elapsed >= totalSeconds, start, pause, reset };
}

export function formatClock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

let audioContext: AudioContext | null = null;

/** A soft two-note chime made with the Web Audio API (no audio files). */
export function playChime(kind: "soft" | "end" = "soft") {
  try {
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) return;
    audioContext ??= new Context();
    const ctx = audioContext;
    if (ctx.state === "suspended") void ctx.resume();
    const notes = kind === "end" ? [523.25, 659.25, 783.99] : [440, 554.37];
    notes.forEach((frequency, index) => {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      const startAt = ctx.currentTime + index * 0.18;
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.12, startAt + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 1.4);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(startAt);
      oscillator.stop(startAt + 1.5);
    });
  } catch {
    // Sound is optional; never let it break a practice.
  }
}
