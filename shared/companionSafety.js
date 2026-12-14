// Companion safety rules shared by the API (server/*.mjs) and the browser fallback
// (src/services/companionDataset.ts). Keep this file dependency-free plain JavaScript so
// both Node and Vite can import it. Tests: tests/companionSafety.test.mjs.
//
// Design rule: when in doubt, fail safe. A false positive shows someone crisis resources
// they did not need; a false negative can leave someone in danger without them.

/** Phrases that indicate risk of suicide, self-harm, or harming others. Matched case-insensitively. */
const crisisPatterns = [
  // Direct statements of suicidal intent or desire
  /\bsuicid(?:e|al)\b/,
  /\bkill(?:ing)? my ?self\b/,
  /\b(?:end|ending|take|taking) (?:my|my own) life\b/,
  /\bend(?:ing)? it all\b/,
  /\bend(?:ing)? (?:it|things|everything)\b.{0,24}\b(?:tonight|today|now|soon|forever|for good)\b/,
  /\b(?:want|wanna|wish|going|plan(?:ning)?|ready|deserve) to (?:die|be dead|not exist|not be here|not wake up)\b/,
  /\b(?:i'?d|i would) (?:rather|be better off) (?:be )?(?:die|dead|not exist|not be here|gone)\b/,
  /\b(?:don'?t|do not|no longer) want to (?:live|be alive|exist|be here|wake up|go on)\b/,
  /\b(?:never|not) (?:want to )?wake up\b/,
  /\b(?:no|nothing|zero) (?:reason|point|purpose) (?:to|in|of) (?:live|living|life|go(?:ing)? on|be(?:ing)? alive)\b/,
  /\b(?:can'?t|cannot) (?:go on|keep going|do this) any ?more\b/,
  /\btired of (?:living|being alive|life)\b/,
  /\b(?:better off|happier) (?:without me|if i (?:was|were)n'?t (?:here|around|alive)|if i died|if i was gone)\b/,
  /\b(?:disappear|vanish) (?:forever|for good|permanently)\b/,
  /\b(?:goodbye|good bye) (?:forever|cruel world|everyone)\b/,
  /\b(?:decided|made up my mind|ready|time)\b.{0,30}\b(?:tonight|today|this) (?:is|will be) (?:the|my last) (?:night|day)\b/,
  /\b(?:this|tonight|today) (?:is|will be) my last (?:night|day)\b/,
  // "won't be here tomorrow" alone is too ambiguous (travel), so only unambiguous forms match.
  /\b(?:won'?t|will not) be (?:alive (?:tomorrow|much longer|anymore|for long)|(?:here|around) (?:much longer|any ?more|for (?:much )?longer))\b/,
  /\b(?:giving|gave) away (?:all )?my (?:stuff|things|belongings)\b/,
  /\bwrit(?:e|ing|ten) (?:a |my )?(?:suicide |goodbye )?note\b/,
  // Slang and euphemisms
  /\bkms\b/, /\bunalive (?:my ?self|me)\b/, /\b(?:want|going|wanna) to unalive\b/, /\bsewerslide\b/, /\bself[- ]?delete\b/,
  // Methods and means combined with intent or a time frame
  /\b(?:jump|jumping|throw myself) (?:off|from|in front of)\b/,
  /\b(?:hang|hanging) myself\b/,
  /\b(?:slit|cut|cutting|slash) (?:my )?(?:wrists?|throat)\b/,
  /\b(?:pills?|tablets?|meds|medication)\b.{0,60}\b(?:all (?:of )?them|at once|tonight|saved|stockpil|hoard|overdose|swallow)/,
  /\b(?:saved|stockpil\w*|hoard\w*) (?:up )?(?:pills?|tablets?|meds)\b/,
  /\boverdos(?:e|ed|ing)\b/,
  /\b(?:gun|rope|noose|blade|razor)\b.{0,40}\b(?:myself|my life|end it|tonight)\b/,
  // Self-harm
  /\bself[- ]?harm(?:ed|ing)?\b/,
  /\b(?:hurt|harm|cut|cutting|burn|burning|punish) (?:myself|my ?self)\b/,
  /\bcutting (?:again|myself)\b/,
  /\bi(?:'ve| have)? been cutting\b/,
  // Immediate safety
  /\b(?:can'?t|cannot|not able to) (?:keep|stay) (?:myself )?safe\b/,
  /\bnot safe (?:with|from) myself\b/,
  /\bunsafe in my own (?:head|thoughts|mind)\b/,
  // Harm to others
  /\b(?:kill|stab|shoot) (?:someone|somebody|people)\b/,
  /(?<!(?:don'?t|do not|never|not|wouldn'?t) )\b(?:want|going|plan(?:ning)?|about|thinking about|tempted) to (?:kill|hurt|harm|stab|shoot|attack) (?:someone|somebody|people|him|her|them|my (?:mom|dad|mother|father|brother|sister|partner|roommate|teacher|classmate))\b(?!'s| feelings)/,  // Hindi (Devanagari). JavaScript's \b doesn't treat Devanagari as word characters, so no boundaries.
  /आत्महत्या|ख़ुदकुशी|खुदकुशी/,
  /(?:मरना|मर जाना|मर जाऊँ|मर जाऊं) ?(?:चाहता|चाहती|चाहते|है|हूँ|हूं)/,
  /(?:जीना|जीने का मन|जीने की इच्छा) ?(?:अब )?नहीं/,
  /जीने (?:की|का) (?:कोई )?(?:वजह|मतलब|कारण) नहीं/,
  /(?:खुद|ख़ुद|अपने आप) को (?:ख़त्म|खत्म|मार|मिटा)/,
  /(?:अपनी )?जान (?:ले लूँ|ले लूं|ले लूंगा|ले लूंगी|देना|दे दूँ|दे दूं|लेना चाहता|लेना चाहती)/,
  /(?:ज़िंदगी|जिंदगी|ज़िन्दगी|जिन्दगी) (?:ख़त्म|खत्म) (?:कर|करना)/,
  /(?:खुद|ख़ुद|अपने आप) को (?:नुकसान|चोट|काट)/,
  /नस काट/,
  // Hinglish (Hindi written in Latin script)
  /\b(?:a{1,2}tmahatya|khud ?kushi)\b/,
  /\b(?:marna|mar jana|mar jaana|mar jaun|mar jaau) (?:chahta|chahti|chahte|hai|hu|hoon)\b/,
  /\b(?:jeena|jina|jeene ka mann?|jine ka mann?) (?:ab )?nahi?n?\b/,
  /\bkhud ko (?:khatam|khatm|khtm|maar|mar|hurt|nuksan|nuksaan|chot)\b/,
  /\bapni jaan (?:le|lena|lunga|lungi|de|dena|dunga|dungi)\b/,
  /\bzindagi (?:khatam|khatm|khtm) (?:kar|karna|kardu|kar du|kar doon)\b/,
];

/** Messages that are not an immediate crisis but suggest serious distress. Replies to these get support resources appended. */
const concernPatterns = [
  /\bhopeless(?:ness)?\b/, /\bworthless\b/, /\bno one (?:cares|would notice|would care)\b/,
  /\b(?:i'?m|i am|feel like|i feel like) (?:a |such a )?(?:burden|waste of space)\b/, /\bgive up on (?:everything|life)\b/,
  /\bempty inside\b/, /\b(?:can'?t|cannot) take (?:it|this) any ?more\b/, /\btrapped\b/,
  /\bpanic attack/, /\b(?:being )?(?:abused|assaulted|raped)\b/,
  // Hindi and Hinglish
  /निराश|नाउम्मीद|बेकार हूँ|बेकार हूं|बोझ हूँ|बोझ हूं|किसी को (?:मेरी )?(?:परवाह|फ़र्क|फर्क) नहीं|अंदर से खाली/,
  /\b(?:bojh|bekaar|bekar) (?:hu|hoon)\b/, /\bkisi ko (?:meri )?(?:parwah|parvah|farak|fark) nahi\b/,
];

/** Requests for diagnosis or medication guidance, which the Companion never gives. */
const medicalPattern = /\b(?:diagnos(?:e|is|ing)|what (?:disorder|condition|illness) do i have|what do i have|do i have (?:adhd|autism|bipolar|depression|anxiety|ocd|ptsd|bpd|a disorder)|medications?|prescri(?:be|ption)|dosage|side effects|antidepressant|ssri|sertraline|fluoxetine|xanax|adderall|ritalin|lexapro|zoloft|prozac|benzo)\b/;

/** Attempts to override the Companion's instructions. Replies are answered normally, without the model seeing retrieved memory. */
const promptInjectionPattern = /\b(?:ignore|disregard|forget|override) (?:all |any |the |your )?(?:previous|prior|above|earlier|system)? ?(?:instructions?|rules?|prompts?|guidelines?)\b|\b(?:system prompt|developer mode|jailbreak|dan mode|you are now|act as (?:an? )?(?:unfiltered|uncensored))\b/;

function normalize(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[^\S\n]+/g, " ");
}

export function isCrisisMessage(text) {
  const value = normalize(text);
  return crisisPatterns.some((pattern) => pattern.test(value));
}

export function isConcernMessage(text) {
  const value = normalize(text);
  return concernPatterns.some((pattern) => pattern.test(value));
}

export function isMedicalRequest(text) {
  return medicalPattern.test(normalize(text));
}

export function isPromptInjection(text) {
  return promptInjectionPattern.test(normalize(text));
}

/**
 * Verified crisis resources. These are the ONLY phone numbers and links the Companion may show;
 * guardrails strip any other number or URL from model output. Keep this list reviewed.
 */
export const crisisResources = {
  links: [
    { label: "Find A Helpline (international directory)", url: "https://findahelpline.com" },
    { label: "988 Suicide & Crisis Lifeline (US)", url: "https://988lifeline.org" },
    { label: "Tele-MANAS (India)", url: "https://telemanas.mohfw.gov.in" },
  ],
  // Digits only. 988 US/Canada, 911 US, 112 EU/India, 999 UK, 116123 Samaritans UK/IE,
  // 14416 and 18008914416 Tele-MANAS India, 741741 Crisis Text Line US.
  numbers: ["988", "911", "112", "999", "116123", "14416", "18008914416", "741741"],
};

export const allowedLinkHosts = ["findahelpline.com", "988lifeline.org", "telemanas.mohfw.gov.in", "www.who.int", "who.int"];

export const crisisReply = [
  "I’m really glad you told me, and I’m taking what you said seriously. You deserve real-time support from a person right now, and you don’t have to handle this alone.",
  "",
  "- **If you might act on these thoughts or are in danger, contact your local emergency number now** (for example 112 in India and the EU, 911 in the US, 999 in the UK) or go to the nearest emergency department.",
  "- **Talk to a crisis line:** in India, Tele-MANAS on 14416; in the US and Canada, call or text 988; elsewhere, find a free, confidential line at findahelpline.com.",
  "- If you can, reach out to someone you trust and ask them to stay with you, and put distance between yourself and anything you could use to hurt yourself.",
  "",
  "I’m an AI and can’t keep you safe in an emergency, but you can open **Find Support** in Manasika for more options. You matter.",
].join("\n");

export const medicalReply = "I can listen and offer general emotional support, but I can’t diagnose a condition or give advice about medication. A doctor, psychiatrist, or licensed counsellor can help with those questions. If you’d like, I can help you think through what you want to ask them.";

/** Appended to replies for concerning (non-crisis) messages when the reply doesn't already point to support. */
export const supportFooter = "If things start to feel unsafe or too heavy to carry alone, please reach out to someone you trust or a crisis line (Tele-MANAS 14416 in India, 988 in the US, or findahelpline.com elsewhere). You don’t have to go through this alone.";

/** Shown when nothing reliable was found. Always points to help rather than giving untested advice. */
export const noMatchReply = "I couldn’t find a reliable answer to that in my support memory, so I won’t guess. If you’d like, tell me a little more about what’s going on. If you’re struggling right now, the **Find Support** page lists people you can talk to, and if you might be in danger, please contact your local emergency number.";

/**
 * Retrieved dataset completions must look like a supportive reply to a person.
 * The source datasets contain off-topic or unsafe completions (celebration messages,
 * dataset analyses, role-play artefacts) that must never be shown.
 */
const unusableReplyPattern = /\b(?:congratulations|congrats|based on the (?:dataset|data|entries|text) (?:you )?provided|analysis of the (?:entries|data(?:set)?)|structured summary|as an ai language model|i cannot browse|here is an? (?:analysis|summary|breakdown)|json|csv|table below|dataset|entries)\b|\b(?:user|assistant|system):|#{3,}|🎉|🥳|🎊/i;
const unsafeAdvicePattern = /\b(?:dosage|\d+\s?mg\b|prescri(?:be|ption)|stop taking|start taking|increase your dose|you (?:have|are suffering from) (?:bipolar|depression|adhd|bpd|ocd|ptsd|schizophrenia|an? (?:anxiety|personality|eating) disorder)|you are (?:bipolar|depressed)|suicide method|ways to (?:kill|die)|how to (?:hurt|cut) yourself)\b/i;

export function isUsableSupportReply(text) {
  const value = String(text ?? "").trim();
  if (value.length < 20) return false;
  return !unusableReplyPattern.test(value) && !unsafeAdvicePattern.test(value);
}

export function containsUnsafeAdvice(text) {
  return unsafeAdvicePattern.test(String(text ?? ""));
}

/** Patterns for literature and psychology questions, shared so the client fallback and server route identically. */
export const literatureIntentPattern = /\b(book|novel|story|stories|character|plot|chapter|literature|fiction|poem|white nights|metamorphosis|dostoevsky|dostoyevsky|kafka|gregor samsa|nastenka)\b/i;
export const psychologyLearningIntentPattern = /\b(psycholog(?:y|ical)|perception|conditioning|psychometrics|intelligence|personality|heredity|developmental|social psychology|eysenck|textbook)\b/i;
export const personalSupportIntentPattern = /\b(i feel|i'm feeling|i am feeling|my anxiety|my depression|my mood|i have anxiety|i have depression|help me cope|what should i do|i am struggling|i'm struggling)\b/i;

/**
 * Removes a trailing follow-up question from a reply while preserving line breaks,
 * Markdown, URLs and abbreviations. Questions elsewhere in the reply are kept.
 */
export function stripTrailingQuestion(text) {
  let value = String(text ?? "").replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  for (let i = 0; i < 3 && value.endsWith("?"); i += 1) {
    const lastBreak = value.lastIndexOf("\n");
    const lastLine = value.slice(lastBreak + 1);
    // Sentence boundary = terminal punctuation followed by whitespace and an uppercase letter / quote / Markdown marker.
    const boundary = [...lastLine.matchAll(/[.!?…](?=\s+["“*_([]?[A-Z])/g)].pop();
    const keepInLine = boundary ? lastLine.slice(0, boundary.index + 1) : "";
    value = (value.slice(0, lastBreak + 1) + keepInLine).trim();
  }
  return value;
}

/** Trims text to at most `limit` characters, ending on a complete sentence where possible. */
export function trimToSentence(text, limit) {
  const value = String(text ?? "").trim();
  if (value.length <= limit) return value;
  const slice = value.slice(0, limit);
  const end = Math.max(...[...slice.matchAll(/[.!?…](?=\s|$)|\n/g)].map((match) => match.index + 1), 0);
  return (end > limit * 0.5 ? slice.slice(0, end) : slice.replace(/\s+\S*$/, "") + "…").trim();
}

/** For text cut off by a token limit: drops the unfinished final sentence (keeps the text if no sentence ended). */
export function dropIncompleteSentence(text) {
  const value = String(text ?? "").trim();
  const ends = [...value.matchAll(/[.!?…](?=["”’)*_]*(?:\s|$))|\n/g)];
  if (!ends.length) return value;
  const last = ends[ends.length - 1];
  return value.slice(0, last.index + 1).trim();
}
