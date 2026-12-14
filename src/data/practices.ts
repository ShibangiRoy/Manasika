import { type IconName } from "../types";

export type GuidedStep = { text: string; seconds: number };
export type GuidedSession = { id: string; title: string; summary: string; icon: IconName; steps: GuidedStep[] };

export const totalSeconds = (session: GuidedSession) => session.steps.reduce((sum, step) => sum + step.seconds, 0);

/** Guided, text-led practices. Step lengths add up to the advertised duration. */
export const guidedSessions: GuidedSession[] = [
  {
    id: "body-scan", title: "Body scan", icon: "leaf",
    summary: "Notice where you’re holding effort, from your jaw to your feet.",
    steps: [
      { text: "Sit or lie comfortably. Let your eyes close or rest softly on one spot.", seconds: 30 },
      { text: "Notice your breath without changing it. In… and out.", seconds: 30 },
      { text: "Bring attention to your forehead and jaw. Let your teeth part slightly.", seconds: 30 },
      { text: "Notice your shoulders. On your next exhale, let them drop a little.", seconds: 30 },
      { text: "Move to your arms and hands. Let your fingers soften.", seconds: 30 },
      { text: "Notice your chest and belly rising and falling.", seconds: 30 },
      { text: "Bring attention to your back where it meets the chair or floor. Let it be supported.", seconds: 30 },
      { text: "Notice your legs, then your feet. Feel the contact with the ground.", seconds: 30 },
      { text: "Now sense your whole body at once, breathing.", seconds: 30 },
      { text: "When you’re ready, gently open your eyes and take in the room around you.", seconds: 30 },
    ],
  },
  {
    id: "bedtime", title: "Bedtime wind-down", icon: "moon",
    summary: "Slow your thoughts and let the day go before sleep.",
    steps: [
      { text: "Dim the lights and put your phone face-down, out of reach.", seconds: 45 },
      { text: "Lie down comfortably. Let your body be heavy.", seconds: 45 },
      { text: "Breathe in for four, and out for six. Let the exhale be slow.", seconds: 60 },
      { text: "Think of one thing from today that went okay, however small.", seconds: 60 },
      { text: "If a worry shows up, imagine placing it on a shelf until tomorrow.", seconds: 60 },
      { text: "Relax your face, your shoulders, your hands.", seconds: 60 },
      { text: "Let your breathing find its own slow rhythm.", seconds: 60 },
      { text: "Nothing else needs doing tonight. Rest.", seconds: 90 },
    ],
  },
  {
    id: "self-talk", title: "Supportive self-talk", icon: "heart",
    summary: "Swap harsh inner words for kinder, truer ones.",
    steps: [
      { text: "Think of something you’ve been hard on yourself about recently.", seconds: 30 },
      { text: "Notice the exact words your inner critic uses. Just notice them.", seconds: 30 },
      { text: "Imagine a close friend said this about themselves. What would you tell them?", seconds: 40 },
      { text: "Try saying that to yourself, silently: “This is hard, and I’m doing my best.”", seconds: 40 },
      { text: "Place a hand on your chest if it feels okay. Breathe slowly.", seconds: 40 },
    ],
  },
  {
    id: "countdown", title: "Gentle countdown", icon: "spark",
    summary: "Count slowly down from ten, one breath at a time.",
    steps: Array.from({ length: 10 }, (_, index) => ({
      text: index === 0 ? "Breathe in slowly… and as you breathe out, silently say “ten”." : `Next breath out: “${10 - index}”. If you lose count, simply start again.`,
      seconds: 30,
    })),
  },
];
