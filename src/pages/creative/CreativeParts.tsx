import { useId, useState } from "react";
import { useFeedback } from "../../components/Feedback";
import { Icon } from "../../components/Icon";
import { RichText, stripMarkdown } from "../../components/RichText";
import { Button } from "../../components/ui";
import { type CreativeMedium, promptLimits, surprisePrompt } from "../../data/creativePrompts";

/** Why a brief can't be sent yet, or "" when it can. */
export function briefProblem(medium: CreativeMedium, value: string) {
  const { min, max } = promptLimits[medium];
  const length = value.trim().length;
  if (!length) return "Write a brief or press “Surprise me”.";
  if (length < min) return `Add a little more detail (at least ${min} characters).`;
  if (length > max) return `Shorten your brief to ${max.toLocaleString()} characters.`;
  return "";
}

/** Editable creative brief with a character counter and a "Surprise me" suggestion. */
export function BriefField({ medium, label, hint, value, onChange, placeholder }: {
  medium: CreativeMedium;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  const id = useId();
  const { max } = promptLimits[medium];
  const over = value.length > max;
  return (
    <div className="brief-field">
      <div className="brief-field-head">
        <label htmlFor={id}>{label}</label>
        <button type="button" className="brief-surprise" onClick={() => onChange(surprisePrompt(medium, value))}>
          <Icon name="spark" size={14} /> Surprise me
        </button>
      </div>
      <textarea id={id} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} rows={4} aria-describedby={`${id}-count`} />
      <div className="brief-field-foot">
        {hint && <small>{hint}</small>}
        <small id={`${id}-count`} className={over ? "brief-count over" : "brief-count"}>{value.length.toLocaleString()} / {max.toLocaleString()}</small>
      </div>
    </div>
  );
}

/** A generated piece of writing: formatted, with Copy / Save / Regenerate and extra actions. */
export function GeneratedText({ title, text, generating, generatingLabel, preserveLines, onSave, onRegenerate, children }: {
  title: string;
  text: string;
  generating: boolean;
  generatingLabel: string;
  preserveLines?: boolean;
  onSave: () => Promise<void>;
  onRegenerate: () => void;
  children?: React.ReactNode;
}) {
  const { toast } = useFeedback();
  const [saving, setSaving] = useState(false);
  if (generating) {
    return (
      <div className="generated-text generated-text-loading" aria-busy="true">
        <span className="generated-text-orb" aria-hidden="true" />
        <p role="status">{generatingLabel}</p>
        <div className="generated-text-lines" aria-hidden="true"><span /><span /><span /></div>
      </div>
    );
  }
  if (!text) return null;
  return (
    <section className="generated-text" aria-label={title}>
      <header>
        <h3>{title}</h3>
        <span className="generated-text-badge"><Icon name="spark" size={12} /> AI draft</span>
      </header>
      <RichText text={text} preserveLines={preserveLines} className="rich-text generated-text-body" />
      <div className="generated-text-actions">
        <Button variant="secondary" onClick={async () => {
          try {
            await navigator.clipboard.writeText(stripMarkdown(text));
            toast({ message: "Copied to your clipboard." });
          } catch {
            toast({ tone: "error", message: "Couldn’t copy. Select the text and copy it instead." });
          }
        }}>Copy</Button>
        <Button variant="secondary" disabled={saving} onClick={async () => { setSaving(true); try { await onSave(); } finally { setSaving(false); } }}>
          {saving ? "Saving…" : "Save to library"}
        </Button>
        {children}
        <Button variant="ghost" onClick={onRegenerate}>Regenerate</Button>
      </div>
    </section>
  );
}

/** Status line for the studio's connection to the creative service. */
export function StudioConnection({ loading, slow, error, onRetry }: { loading: boolean; slow: boolean; error: string; onRetry: () => void }) {
  if (error) {
    return (
      <div className="studio-connection studio-connection-error" role="alert">
        <span>The creative studio couldn’t connect. {error}</span>
        <Button variant="secondary" onClick={onRetry}>Try again</Button>
      </div>
    );
  }
  if (loading) {
    return (
      <div className="studio-connection" role="status">
        <span className="studio-connection-dot" aria-hidden="true" />
        {slow ? "Waking up the creative studio — the first visit after a quiet spell can take up to a minute." : "Connecting to the creative studio…"}
      </div>
    );
  }
  return null;
}
