import { useId, useState } from "react";
import { useFeedback } from "../components/Feedback";
import { Button, Modal, Tag } from "../components/ui";

const people = ["my college counsellor", "a teacher or mentor", "a family member", "a friend", "a doctor"] as const;
const needs = ["to be listened to", "help making a plan", "some flexibility with deadlines", "a referral to someone who can help", "someone to check in on me"] as const;

/** Builds a short, editable script for asking someone for support. */
export function SupportScript({ close }: { close: () => void }) {
  const { toast } = useFeedback();
  const id = useId();
  const [who, setWho] = useState<(typeof people)[number]>(people[0]);
  const [situation, setSituation] = useState("");
  const [wanted, setWanted] = useState<string[]>([needs[0]]);
  const script = [
    "Hi — I wanted to talk to you about something I’ve been finding hard.",
    situation.trim() ? `Lately, ${situation.trim().replace(/\.$/, "")}.` : "Lately, things have been feeling heavier than usual.",
    wanted.length ? `What would help me most right now is ${wanted.join(", and ")}.` : "",
    "I’m not sure exactly what I need yet, but I’d really appreciate your time.",
  ].filter(Boolean).join(" ");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(script);
      toast({ message: "Copied. You can paste it into a message or read it aloud." });
    } catch {
      toast({ tone: "error", message: "Couldn’t copy. Select the text and copy it instead." });
    }
  };

  return (
    <Modal title="Plan what to say" close={close}>
      <div className="support-script">
        <fieldset>
          <legend>Who are you reaching out to?</legend>
          <div className="tag-wrap">{people.map((person) => <Tag key={person} active={who === person} onClick={() => setWho(person)}>{person.replace(/^(my|a) /, "")}</Tag>)}</div>
        </fieldset>
        <label className="field" htmlFor={`${id}-situation`}>
          <span>What’s been going on? <small>Optional · a sentence is enough</small></span>
          <textarea id={`${id}-situation`} rows={3} value={situation} onChange={(event) => setSituation(event.target.value)} placeholder="I’ve been struggling to sleep and keep up with classes" />
        </label>
        <fieldset>
          <legend>What would help?</legend>
          <div className="tag-wrap">{needs.map((need) => <Tag key={need} active={wanted.includes(need)} onClick={() => setWanted((items) => (items.includes(need) ? items.filter((item) => item !== need) : [...items, need]))}>{need}</Tag>)}</div>
        </fieldset>
        <div className="support-script-preview" aria-live="polite">
          <small>Your words</small>
          <p>{script}</p>
        </div>
        <div className="modal-actions">
          <Button variant="ghost" onClick={close}>Close</Button>
          <Button onClick={() => void copy()}>Copy these words</Button>
        </div>
      </div>
    </Modal>
  );
}
