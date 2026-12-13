import { useEffect, useRef, useState } from "react";
import { Icon } from "../../components/Icon";
import { Button } from "../../components/ui";

const MAX_SECONDS = 300;

/** The first audio format this browser can record (WebM in Chrome/Firefox, MP4/M4A in Safari). */
function recordingFormat() {
  const candidates = [
    { mime: "audio/webm;codecs=opus", ext: "webm" },
    { mime: "audio/webm", ext: "webm" },
    { mime: "audio/mp4", ext: "m4a" },
    { mime: "audio/ogg;codecs=opus", ext: "ogg" },
  ];
  if (typeof MediaRecorder === "undefined") return null;
  return candidates.find((candidate) => MediaRecorder.isTypeSupported?.(candidate.mime)) ?? null;
}

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

type State = "idle" | "requesting" | "recording" | "recorded";

/** Records a voice memo or melody with the microphone, plays it back, and hands it to onSave. */
export function VoiceRecorder({ onSave, saving }: { onSave: (file: File) => Promise<boolean>; saving: boolean }) {
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [recording, setRecording] = useState<{ file: File; url: string } | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const format = recordingFormat();

  const stopTracks = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
  };

  useEffect(() => () => {
    stopTracks();
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, []);
  useEffect(() => () => { if (recording) URL.revokeObjectURL(recording.url); }, [recording]);

  const start = async () => {
    if (!format || !navigator.mediaDevices?.getUserMedia) {
      setError("Recording isn’t supported in this browser. You can upload an audio file to your library instead.");
      return;
    }
    setError("");
    setState("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream, { mimeType: format.mime });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        stopTracks();
        const blob = new Blob(chunks, { type: format.mime.split(";")[0] });
        const stamp = new Date().toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }).replace(/[/:,]/g, "-");
        const file = new File([blob], `Recording ${stamp}.${format.ext}`, { type: blob.type });
        setRecording({ file, url: URL.createObjectURL(blob) });
        setState("recorded");
      };
      recorderRef.current = recorder;
      recorder.start();
      setSeconds(0);
      setState("recording");
      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        const elapsed = (Date.now() - startedAt) / 1000;
        setSeconds(elapsed);
        if (elapsed >= MAX_SECONDS && recorder.state === "recording") recorder.stop();
      }, 250);
    } catch (cause) {
      stopTracks();
      setState("idle");
      const name = cause instanceof DOMException ? cause.name : "";
      setError(name === "NotAllowedError"
        ? "Microphone access was blocked. Allow it in your browser’s site settings to record."
        : name === "NotFoundError"
          ? "No microphone was found on this device."
          : "The microphone couldn’t be started. Please try again.");
    }
  };

  const stop = () => { if (recorderRef.current?.state === "recording") recorderRef.current.stop(); };
  const discard = () => { setRecording(null); setState("idle"); setSeconds(0); };
  const save = async () => {
    if (!recording) return;
    if (await onSave(recording.file)) discard();
  };

  return (
    <div className="voice-recorder" data-state={state}>
      <div className="voice-recorder-visual" aria-hidden="true">
        <span className="voice-recorder-pulse" />
        <Icon name="play" size={28} />
      </div>
      <div className="voice-recorder-status" role="status" aria-live="polite">
        {state === "recording" ? <><b className="voice-recorder-dot" /> Recording · {clock(seconds)} / {clock(MAX_SECONDS)}</>
          : state === "requesting" ? "Waiting for microphone permission…"
          : state === "recorded" ? `Recorded ${clock(seconds)}`
          : "Hum a melody, sing a line, or say an idea out loud."}
      </div>
      {state === "recorded" && recording && (
        <audio className="voice-recorder-player" controls src={recording.url} aria-label="Play back your recording" />
      )}
      <div className="voice-recorder-actions">
        {(state === "idle" || state === "requesting") && (
          <Button onClick={start} disabled={state === "requesting"} icon="play">{state === "requesting" ? "Starting…" : "Start recording"}</Button>
        )}
        {state === "recording" && <Button onClick={stop} variant="danger">Stop recording</Button>}
        {state === "recorded" && (
          <>
            <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save to library"}</Button>
            <Button variant="ghost" onClick={discard} disabled={saving}>Discard</Button>
          </>
        )}
      </div>
      {error && <p className="creative-inline-error" role="alert">{error}</p>}
      <small className="voice-recorder-note">Microphone access is requested only when you press record. Nothing is recorded automatically.</small>
    </div>
  );
}
