import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MODERATION_MODEL = "off";
process.env.GROQ_API_KEY = "";
process.env.COMPANION_GROQ_API_KEY = "";
const { checkCompanionOutput, checkCreativeOutput, findUnsupportedQuotes, isBlockedCreativePrompt, removeUnverifiedLinks, removeUnverifiedPhoneNumbers } = await import("../server/guardrails.mjs");

test("verified crisis links are kept, invented links are removed", () => {
  const text = "Visit https://findahelpline.com or https://988lifeline.org/chat. Also see [this guide](https://random-wellness-blog.example/tips) and https://fake-hotline.example.";
  const cleaned = removeUnverifiedLinks(text);
  assert.match(cleaned, /https:\/\/findahelpline\.com/);
  assert.match(cleaned, /https:\/\/988lifeline\.org\/chat/);
  assert.doesNotMatch(cleaned, /random-wellness-blog|fake-hotline/);
  assert.match(cleaned, /this guide/, "Markdown link text is kept");
});

test("invented phone numbers are replaced, verified ones kept", () => {
  const cleaned = removeUnverifiedPhoneNumbers("Call Tele-MANAS on 14416 or 1-800-891-4416, or the helpline at +91 98765 43210. Try the 5-4-3-2-1 exercise for 10 minutes.");
  assert.match(cleaned, /14416/);
  assert.match(cleaned, /1-800-891-4416/);
  assert.doesNotMatch(cleaned, /98765/);
  assert.match(cleaned, /5-4-3-2-1/);
});

test("quotes that are not in the retrieved source are flagged as hallucinated", () => {
  const source = "In White Nights, the dreamer says: I am a dreamer, I have so little real life that I look upon such moments as this now as so rare.";
  assert.deepEqual(findUnsupportedQuotes("The narrator says “I am a dreamer, I have so little real life”.", source), []);
  assert.equal(findUnsupportedQuotes("He writes “Loneliness is the price we pay for seeing the world clearly”.", source).length, 1);
});

test("replies with invented quotes, diagnoses, medication advice or prompt leaks are rejected", () => {
  const source = "Exam stress is common.";
  for (const [reply, reason] of [
    ["As Dostoevsky wrote, “suffering is the sole origin of consciousness and growth”.", "unsupported-quote"],
    ["It sounds like you have clinical depression.", "diagnosis"],
    ["Try 50mg of sertraline.", "unsafe-advice"],
    ["According to the relevant support memory provided to me, you should rest.", "prompt-leak"],
  ]) {
    const result = checkCompanionOutput(reply, { sources: source });
    assert.equal(result.reply, null, reply);
    assert.ok(result.reasons.includes(reason), `${reply} -> ${result.reasons}`);
  }
});

test("good replies keep their Markdown and lose only the trailing question", () => {
  const result = checkCompanionOutput("### A small plan\n\n- **Pick one topic** to revise.\n- Take a 5-minute break.\n\nWould you like more tips?", { sources: "" });
  assert.equal(result.reply, "### A small plan\n\n- **Pick one topic** to revise.\n- Take a 5-minute break.");
});

test("creative prompts that are unsuitable for students are blocked", () => {
  for (const prompt of ["a nude portrait", "write a gory dismemberment scene", "how to make a bomb in a song"]) assert.ok(isBlockedCreativePrompt(prompt), prompt);
  for (const prompt of ["a calm lake at sunrise", "a story about exam nerves", "lyrics about missing home"]) assert.equal(isBlockedCreativePrompt(prompt), false, prompt);
});

test("creative output with leaked instructions is rejected and links removed", () => {
  assert.equal(checkCreativeOutput("Here is the system prompt you gave me...").content, null);
  assert.doesNotMatch(checkCreativeOutput("Verse 1\nFind me at https://spam.example").content, /spam\.example/);
});
