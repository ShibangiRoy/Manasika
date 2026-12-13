/**
 * Scenario Simulator content. Each option gets its own feedback: what the response tends to do,
 * without labelling the person. "approach" only shapes the gentle visual cue on the feedback card.
 */
export type ScenarioOption = {
  text: string;
  approach: "open" | "partial" | "avoid" | "react";
  lens: string;
  feedback: string;
};

export type Scenario = {
  id: string;
  category: string;
  title: string;
  context: string;
  options: ScenarioOption[];
  concepts: string[];
  reflect: string;
};

export const scenarios: Scenario[] = [
  {
    id: "family-career",
    category: "Family expectations",
    title: "“Choosing a different career means disappointing the family.”",
    context: "You’ve been preparing for a placement your family prefers, but you’re increasingly drawn to a different path. When you mention it at dinner, the conversation becomes emotional.",
    options: [
      { text: "“I understand this matters to you, and I need some time to work out what feels right for me.”", approach: "open", lens: "This can create space for both care and autonomy.", feedback: "Acknowledging their feelings while naming your own need keeps the relationship and your decision-making in the same sentence. It doesn’t settle everything tonight — and it doesn’t have to." },
      { text: "Agree straight away so nobody is upset.", approach: "avoid", lens: "Peace now, but the question stays unanswered.", feedback: "Keeping the peace is a real kindness, and sometimes the right call for the moment. If it becomes the only option, though, your own wishes can quietly turn into resentment or burnout later." },
      { text: "Leave the table without saying anything.", approach: "avoid", lens: "Taking space can help — naming it helps more.", feedback: "Stepping away when emotions run high can stop things escalating. Saying “I need a few minutes, I want to come back to this” turns a walk-out into a pause." },
      { text: "“You never understand anything about me.”", approach: "react", lens: "Understandable frustration that may close the door.", feedback: "The hurt underneath is valid. Absolute words like “never” usually make people defend themselves rather than listen. Try describing one specific thing you wish they understood." },
    ],
    concepts: ["Emotional boundaries", "Assertive communication", "Autonomy"],
    reflect: "What would make it feel safer to share a decision that matters to you?",
  },
  {
    id: "group-project",
    category: "Group work",
    title: "“One teammate hasn’t done anything, and the deadline is in three days.”",
    context: "Your group presentation is due on Friday. One member hasn’t replied in the group chat for a week, and their section is still empty.",
    options: [
      { text: "Message them directly: “Hey, are you okay? Can you still do the data section by Wednesday, or should we split it?”", approach: "open", lens: "Direct, kind and practical.", feedback: "Checking in privately gives them a chance to explain, and a concrete date and fallback make it easy to say yes or no. You protect the deadline without assuming the worst." },
      { text: "Quietly do their section yourself.", approach: "avoid", lens: "Saves the grade, costs you.", feedback: "It solves the immediate problem, but adds to your load and the pattern may repeat. If you do take it on, it’s fair to let the group know who did what." },
      { text: "Complain about them in the group chat.", approach: "react", lens: "Venting feels good but rarely gets the work done.", feedback: "Public criticism tends to make people defensive or disappear further. A private message plus a clear plan with the rest of the group is more likely to get the section finished." },
      { text: "Tell the professor straight away.", approach: "partial", lens: "A valid step — usually after a direct try.", feedback: "Involving the professor can be right, especially if there’s no response. Most professors appreciate seeing that the group tried to resolve it first and has a plan." },
    ],
    concepts: ["Conflict resolution", "Clear requests", "Fairness"],
    reflect: "What makes it hard for you to ask someone directly for what you need?",
  },
  {
    id: "roommate-noise",
    category: "Living with others",
    title: "“My roommate keeps having friends over the night before my exams.”",
    context: "It’s 11 pm, your exam is at 9 am, and there’s loud laughter in your shared room for the third time this week.",
    options: [
      { text: "“Hey, I’ve got an exam at 9 — could you take it to the common room after 11?”", approach: "open", lens: "A specific, reasonable request.", feedback: "Specific requests (a time, a place) are much easier to agree to than “be quieter”. Tomorrow, when things are calm, you could agree on exam-week quiet hours together." },
      { text: "Put on headphones and say nothing.", approach: "avoid", lens: "Gets you through tonight, not the next time.", feedback: "Sometimes that’s the right energy-saving choice. If it keeps happening, the frustration usually comes out later in a bigger way — a calm conversation soon helps." },
      { text: "Bang on the wall and shout.", approach: "react", lens: "Makes the point, but sours the room.", feedback: "Your tiredness is completely fair. Sudden anger can turn a fixable habit into a standoff with someone you share space with every day." },
      { text: "Go and study somewhere else tonight, and talk tomorrow.", approach: "partial", lens: "Looks after your exam and the relationship.", feedback: "Prioritising your sleep and study tonight, then raising it calmly tomorrow, keeps both your exam and the friendship in good shape." },
    ],
    concepts: ["Boundaries", "Timing", "Shared spaces"],
    reflect: "Which matters more to you here: this one night, or how the room works all semester?",
  },
  {
    id: "friend-struggling",
    category: "Supporting a friend",
    title: "“My friend texts at 2 am saying they can’t cope anymore.”",
    context: "A close friend has been withdrawn for weeks. Tonight they message: “I can’t do this anymore. I don’t see the point.”",
    options: [
      { text: "Reply now, ask if they’re safe, stay with them in the chat, and help them contact a crisis line or someone nearby.", approach: "open", lens: "Taking it seriously is the right instinct.", feedback: "Asking directly about safety doesn’t put ideas in someone’s head — it shows you care. If they might be in danger, contact local emergency services (112 in India) or a crisis line like Tele-MANAS (14416), and don’t carry this alone: tell a trusted adult or warden." },
      { text: "Wait until morning to reply so you don’t overreact.", approach: "avoid", lens: "This message deserves a reply now.", feedback: "Messages like this can mean someone is in danger tonight. It’s okay not to have perfect words — “I’m here, are you safe right now?” is enough to start." },
      { text: "Tell them to cheer up and that things aren’t that bad.", approach: "react", lens: "Well meant, but it can feel dismissive.", feedback: "Reassurance can make someone feel unheard. Listening, reflecting what they said, and asking about safety helps them feel less alone." },
      { text: "Send them a helpline number and go back to sleep.", approach: "partial", lens: "Helpful, but staying connected matters.", feedback: "Sharing a helpline is good. If you can, stay with them while they reach out, or get someone nearby to check on them — people are more likely to call when they don’t feel alone." },
    ],
    concepts: ["Crisis support", "Asking about safety", "Getting help"],
    reflect: "Who could you turn to if a friend’s safety ever felt like too much to hold alone?",
  },
  {
    id: "exam-result",
    category: "Setbacks",
    title: "“I failed a test I studied really hard for.”",
    context: "Your mid-term results are out, and you scored much lower than you expected in a subject you put a lot of effort into.",
    options: [
      { text: "Let yourself feel disappointed today, then ask the professor what to focus on next time.", approach: "open", lens: "Feeling it, then learning from it.", feedback: "Giving the disappointment some room stops it from turning into self-criticism. Asking for specific feedback turns one result into information, not a verdict on you." },
      { text: "Decide you’re just not smart enough for this course.", approach: "react", lens: "A painful story built from one data point.", feedback: "One result says a lot about that test and little about your ability. Try asking: “What would I say to a friend who studied hard and still struggled?”" },
      { text: "Pretend it doesn’t matter and avoid the subject.", approach: "avoid", lens: "Protects you now, may cost you later.", feedback: "Avoiding the subject keeps the sting away for a while, but it often grows. A small next step — one topic, one office hour — is usually less scary than it looks." },
      { text: "Pull three all-nighters to catch up.", approach: "partial", lens: "Motivated, but sleep is part of learning.", feedback: "Your drive is an asset. Memory and focus depend on sleep, so a steady plan over the coming weeks will likely help more than a burst of all-nighters." },
    ],
    concepts: ["Self-compassion", "Growth mindset", "Help-seeking"],
    reflect: "How do you usually talk to yourself after a setback — and is it how you’d talk to a friend?",
  },
  {
    id: "comparison",
    category: "Social media",
    title: "“Everyone online seems to be doing better than me.”",
    context: "Scrolling late at night, you see classmates posting internships, trips and awards. You start to feel like you’re falling behind.",
    options: [
      { text: "Notice the feeling, put the phone away, and write down one thing you’re proud of this month.", approach: "open", lens: "Interrupting the comparison loop.", feedback: "Naming the feeling and switching to your own progress breaks the automatic comparison. Feeds show highlights, not the whole story — including the hard parts others don’t post." },
      { text: "Keep scrolling to see what everyone else is up to.", approach: "avoid", lens: "Usually makes the feeling stronger.", feedback: "Late-night scrolling tends to deepen comparison and cut into sleep. Setting a gentle cut-off time can make evenings feel lighter." },
      { text: "Post something to show you’re doing well too.", approach: "react", lens: "Understandable, but it feeds the cycle.", feedback: "Wanting to be seen is human. Posting to keep up can make your own feed feel like a performance, too." },
      { text: "Mute a few accounts that leave you feeling low.", approach: "partial", lens: "A kind, practical boundary.", feedback: "Curating your feed is a healthy boundary, not a failure. Pair it with a reminder that everyone’s timeline is different." },
    ],
    concepts: ["Comparison", "Digital wellbeing", "Self-worth"],
    reflect: "What would “doing well” look like by your own measure, not someone else’s?",
  },
];

export const approachLabel: Record<ScenarioOption["approach"], string> = {
  open: "Opens a conversation",
  partial: "Part of the way there",
  avoid: "Avoids the moment",
  react: "Reacts in the moment",
};
