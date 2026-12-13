import { type IconName } from "../types";

/**
 * Discover library. Educational, plain-language articles — not diagnosis or treatment.
 * `tags` feed search (synonyms and everyday words people actually type).
 */
export type Article = {
  id: string;
  title: string;
  summary: string;
  category: "Self-awareness" | "Relationships" | "Wellbeing" | "Growth" | "Student life";
  minutes: number;
  icon: IconName;
  tags: string[];
  looksLike: string;
  psychology: string;
  example: string;
  takeaways: string[];
  seekHelp: string;
  reflect: string;
};

const seekHelpGeneral = "If these feelings are intense, last for weeks, or get in the way of sleep, eating, study or relationships, it’s worth talking to a counsellor, doctor or your campus wellbeing service. If you ever feel unsafe, contact local emergency services or a crisis line such as Tele-MANAS (14416 in India).";

export const articles: Article[] = [
  {
    id: "attachment-styles", title: "Attachment Styles", category: "Relationships", minutes: 8, icon: "heart",
    summary: "Explore how early bonds may shape the ways we seek closeness and safety.",
    tags: ["attachment", "relationships", "anxious attachment", "avoidant", "partner", "closeness", "trust"],
    looksLike: "You might notice that when someone takes a while to reply, your mind races to the worst explanation — or the opposite: when someone gets close, you feel an urge to pull away. These are common patterns in how people seek comfort and safety with others.",
    psychology: "Attachment theory suggests that early relationships with caregivers shape our expectations of closeness: whether others will be there, and whether it’s safe to need them. Researchers describe broad styles — secure, anxious and avoidant — but most people are a mix, and styles can shift with supportive relationships over time.",
    example: "Riya’s friend doesn’t answer her message all evening. Riya starts drafting apologies, sure she said something wrong. The next morning her friend replies: her phone had died. Noticing the pattern, Riya starts telling herself, “Silence usually means busy, not upset.”",
    takeaways: ["Notice the story your mind tells when someone is distant, and check it against the evidence.", "Name the need underneath (reassurance, space) and ask for it directly.", "Spend time in relationships that feel steady; security is learned through experience."],
    seekHelp: seekHelpGeneral,
    reflect: "When you feel unsure about someone, what do you usually do — reach out, or pull back?",
  },
  {
    id: "people-pleasing", title: "People-Pleasing", category: "Self-awareness", minutes: 6, icon: "leaf",
    summary: "Understand why saying yes can feel safer than expressing what you need.",
    tags: ["people pleasing", "saying no", "guilt", "approval", "fawning", "boundaries"],
    looksLike: "Agreeing before you’ve checked what you want. Feeling responsible for everyone’s mood. Apologising for having needs, or feeling anxious for hours after saying no.",
    psychology: "People-pleasing often develops as a way to keep relationships safe — if others are happy, nothing bad happens. It can be a sign of real kindness and sensitivity. The cost comes when your own needs consistently go unmet, which can lead to resentment, exhaustion and losing touch with what you actually want.",
    example: "Arjun agrees to cover a friend’s shift, edit a classmate’s essay and attend a family function — all on the weekend before his exam. He feels proud of being dependable, then overwhelmed and quietly angry. Next time he tries: “Let me check my week and get back to you.”",
    takeaways: ["Buy time: “Let me check and get back to you” gives you space to decide.", "Start with small, low-stakes no’s to build the muscle.", "Remember: someone’s disappointment is information, not proof you did something wrong."],
    seekHelp: seekHelpGeneral,
    reflect: "What would you say yes to this week if you weren’t worried about anyone’s reaction?",
  },
  {
    id: "emotional-boundaries", title: "Emotional Boundaries", category: "Relationships", minutes: 7, icon: "spark",
    summary: "Learn gentle ways to protect your energy while staying connected.",
    tags: ["boundaries", "limits", "saying no", "energy", "relationships", "respect"],
    looksLike: "Feeling drained after certain conversations, carrying other people’s problems as if they were yours, or saying yes and then dreading it.",
    psychology: "Boundaries are the limits that help us understand where our responsibilities end and another person’s begin. They can be flexible and caring — having a boundary does not mean you care less. Clear boundaries often make relationships safer, because people know where they stand.",
    example: "A classmate asks for your notes the night before an exam. You want to help, but you also need to revise. A boundary might sound like: “I can share the first two chapters tonight, but I need the rest of the evening for my own preparation.”",
    takeaways: ["Pause before answering, and name what you can offer.", "Keep explanations short — you don’t need to justify every limit.", "Expect some discomfort at first; it usually means you’re doing something new, not something wrong."],
    seekHelp: seekHelpGeneral,
    reflect: "Where do you wish it felt safer to say “not right now”?",
  },
  {
    id: "emotional-regulation", title: "Emotional Regulation", category: "Wellbeing", minutes: 9, icon: "mood",
    summary: "Practical ways to make space for a feeling before choosing your next step.",
    tags: ["emotions", "anger", "overwhelm", "calm down", "coping", "feelings", "regulation"],
    looksLike: "Feelings arriving all at once — snapping at someone, crying suddenly, or shutting down — and only understanding afterwards what was going on.",
    psychology: "Emotional regulation isn’t about getting rid of feelings; it’s about noticing them early and choosing how to respond. Strategies that tend to help include naming the emotion (“I feel frustrated”), slowing the breath, and changing what you pay attention to. Even naming a feeling can reduce its intensity.",
    example: "Meera gets a harsh comment on her assignment and feels her face go hot. Instead of replying straight away, she types her feelings into her notes app, takes ten slow breaths, and replies the next morning with a clear question.",
    takeaways: ["Name it to tame it: give the feeling a specific word.", "Use your body: slow exhales and a short walk help the nervous system settle.", "Delay big decisions or messages until the intensity drops."],
    seekHelp: seekHelpGeneral,
    reflect: "What’s one early sign in your body that a strong feeling is on its way?",
  },
  {
    id: "learned-helplessness", title: "Learned Helplessness", category: "Self-awareness", minutes: 10, icon: "growth",
    summary: "Why repeated setbacks can make change feel impossible — and how agency returns.",
    tags: ["helpless", "giving up", "motivation", "stuck", "hopeless", "agency"],
    looksLike: "Thinking “there’s no point trying” after a few setbacks, even when the situation has changed. Avoiding things you might actually be able to influence.",
    psychology: "When effort repeatedly doesn’t change outcomes, people can learn to expect that it never will. Later research suggests the reverse is also true: experiences of control can be learned. Small, achievable wins help rebuild the sense that your actions matter.",
    example: "After failing two maths tests, Kabir stops attending tutorials. A friend suggests trying just one practice question a day. A week later, Kabir notices he can do more than he thought — and the next tutorial feels less pointless.",
    takeaways: ["Separate what you can and can’t influence, and focus on one small controllable step.", "Track tiny wins; they’re evidence against “nothing works”.", "Ask for help early — support changes outcomes."],
    seekHelp: seekHelpGeneral,
    reflect: "What’s one small thing within your control this week?",
  },
  {
    id: "hypervigilance", title: "Hypervigilance", category: "Wellbeing", minutes: 7, icon: "moon",
    summary: "A gentle guide to understanding why your mind may stay alert for danger.",
    tags: ["on edge", "alert", "jumpy", "anxiety", "trauma", "can't relax", "startle"],
    looksLike: "Scanning rooms for exits, startling easily, struggling to relax even when things are calm, or reading tone into every message.",
    psychology: "Hypervigilance is the nervous system staying on high alert, often after stressful or frightening experiences. It’s a protective response that once made sense. Over time, safe experiences, grounding and support can help the body learn that it’s okay to stand down.",
    example: "In a crowded canteen, Sana always sits facing the door and finds it hard to eat. She practises noticing five things she can see and three things she can hear, and finds her shoulders drop a little each time.",
    takeaways: ["Grounding (5–4–3–2–1) brings attention back to the present moment.", "Predictable routines help the nervous system feel safer.", "Be gentle with yourself — this is protection, not weakness."],
    seekHelp: "Hypervigilance after a frightening or traumatic experience can improve a lot with specialist support. A counsellor or doctor can help. If you feel unsafe, contact local emergency services or Tele-MANAS (14416 in India).",
    reflect: "Where do you feel safest, and what makes it feel that way?",
  },
  {
    id: "childhood-conditioning", title: "Childhood Conditioning", category: "Self-awareness", minutes: 11, icon: "book",
    summary: "Notice inherited rules and decide which ones still belong in your life.",
    tags: ["childhood", "family rules", "upbringing", "beliefs", "patterns", "parents"],
    looksLike: "Rules that feel like facts: “rest must be earned”, “don’t show sadness”, “good marks mean you’re worthy”. Feeling guilty when you break them, even as an adult.",
    psychology: "Children learn how the world works from the people around them. Many of these lessons were useful at the time. As we grow, we can look at them with curiosity — keeping the ones that still fit our values and gently updating the ones that don’t.",
    example: "Ananya grew up hearing that any grade below 90 was a failure. At college, she notices panic every time she gets an 80. She starts asking: “Whose voice is this? Do I agree with it now?”",
    takeaways: ["Write down a few “rules” you live by and where they came from.", "Ask whether each rule still helps you.", "Practise a kinder alternative sentence for the ones that don’t."],
    seekHelp: seekHelpGeneral,
    reflect: "Which family “rule” would you like to keep, and which would you like to soften?",
  },
  {
    id: "self-esteem", title: "Self-Esteem", category: "Growth", minutes: 8, icon: "heart",
    summary: "Build a kinder inner relationship that isn’t dependent on achievement.",
    tags: ["self worth", "confidence", "self esteem", "self-compassion", "inner critic", "worth"],
    looksLike: "Your mood rising and falling with grades, likes or praise. A harsh inner voice that notices every mistake and none of the effort.",
    psychology: "Self-esteem that depends entirely on achievement tends to be fragile. Self-compassion — treating yourself with the understanding you’d offer a friend — is linked to more motivation, not less, and helps people recover from setbacks.",
    example: "After a presentation, Dev replays the one sentence he stumbled on. He tries writing down three things that went well and what he’d tell a friend who’d given the same talk.",
    takeaways: ["Notice your inner critic’s tone and try a kinder rephrasing.", "Value effort and growth, not only results.", "Spend time on activities you enjoy for their own sake."],
    seekHelp: seekHelpGeneral,
    reflect: "What would you say to a friend who was being as hard on themselves as you are?",
  },
  {
    id: "sleep", title: "Sleep and the Student Mind", category: "Student life", minutes: 7, icon: "moon",
    summary: "Why sleep matters for memory and mood — and realistic ways to get more of it.",
    tags: ["sleep", "insomnia", "tired", "can't sleep", "all-nighter", "rest", "fatigue"],
    looksLike: "Scrolling late into the night, lying awake replaying the day, sleeping very differently on weekdays and weekends, or relying on all-nighters before exams.",
    psychology: "During sleep, the brain consolidates what you learned during the day, and short sleep makes emotions harder to manage. Regular sleep and wake times, morning light and a wind-down routine tend to help more than any single trick.",
    example: "Ishaan’s all-nighters leave him foggy in exams. He experiments with stopping study at 11 pm, putting his phone across the room, and reviewing flashcards in the morning instead. His recall improves.",
    takeaways: ["Keep wake-up time roughly the same every day, even on weekends.", "Build a 20-minute screen-free wind-down before bed.", "If you can’t sleep after ~20 minutes, get up and do something calm until you feel sleepy."],
    seekHelp: "If poor sleep lasts for several weeks or affects your daily life, talk to a doctor or campus health service — there are effective treatments for insomnia. " + "If worries are keeping you awake because you feel unsafe, contact local emergency services or Tele-MANAS (14416 in India).",
    reflect: "What’s one small change to your evenings you could try this week?",
  },
  {
    id: "exam-stress", title: "Exam Stress", category: "Student life", minutes: 8, icon: "student",
    summary: "Understand pressure before exams and turn it into a plan you can follow.",
    tags: ["exam", "exams", "stress", "test anxiety", "pressure", "study", "deadline", "marks"],
    looksLike: "Racing thoughts, trouble concentrating, headaches, procrastinating on the subject you fear most, or blanking in the exam despite studying.",
    psychology: "Some stress sharpens focus; too much narrows attention and makes recall harder. Planning, practising under exam-like conditions, and calming the body before and during the exam all help bring stress back into a useful range.",
    example: "With five exams in two weeks, Priya feels frozen. She lists every topic, picks three for today, and studies in 25-minute blocks with short breaks. Seeing items crossed off makes the pile feel smaller.",
    takeaways: ["Break revision into small, specific tasks and schedule them.", "Practise past papers to make the exam feel familiar.", "Use slow breathing before and during the exam to steady your focus."],
    seekHelp: seekHelpGeneral,
    reflect: "Which exam feels heaviest, and what’s the very first step for it?",
  },
  {
    id: "anxiety", title: "Understanding Anxiety", category: "Wellbeing", minutes: 9, icon: "spark",
    summary: "What anxiety is, why it shows up, and gentle ways to respond to it.",
    tags: ["anxiety", "anxious", "worry", "panic", "nervous", "overthinking", "fear"],
    looksLike: "Constant “what ifs”, a tight chest or racing heart, avoiding situations that feel risky, or seeking reassurance again and again.",
    psychology: "Anxiety is the body’s alarm system preparing you for threat. It becomes a problem when the alarm goes off often, or for things that aren’t dangerous. Avoidance brings short-term relief but tends to keep anxiety going; gradually facing feared situations, with support, helps it settle.",
    example: "Aisha avoids speaking in class because her heart pounds. She starts by asking one question in a small tutorial. It’s uncomfortable but okay — and the next time is a little easier.",
    takeaways: ["Notice anxious thoughts as thoughts, not facts.", "Slow, longer exhales calm the body’s alarm.", "Approach feared situations in small steps rather than avoiding them entirely."],
    seekHelp: "If anxiety is frequent, intense, or stops you doing things that matter, talk to a counsellor or doctor — anxiety responds well to support. " + "If you feel unsafe, contact local emergency services or Tele-MANAS (14416 in India).",
    reflect: "What situation have you been avoiding, and what would a tiny first step look like?",
  },
  {
    id: "loneliness", title: "Loneliness", category: "Relationships", minutes: 7, icon: "users",
    summary: "Loneliness is common and human — here’s how connection can grow again.",
    tags: ["lonely", "loneliness", "isolated", "no friends", "alone", "connection", "belonging"],
    looksLike: "Feeling alone even in a crowd, scrolling to feel connected, or believing everyone else already has their group.",
    psychology: "Loneliness is a signal, like hunger, that we need connection. It can make us more alert to rejection, which sometimes keeps us from reaching out. Small, regular contact — the same class, the same club, the same café — builds familiarity that often turns into friendship.",
    example: "In his first semester, Rohan eats alone most days. He joins a weekly music club and keeps going even when the first sessions feel awkward. By week five, he has people to sit with.",
    takeaways: ["Look for repeated contact: weekly clubs, study groups, volunteering.", "Start with small interactions — a question, a compliment.", "Remember many people feel the same; reaching out is often welcome."],
    seekHelp: seekHelpGeneral,
    reflect: "Where could you see the same faces regularly this month?",
  },
  {
    id: "burnout", title: "Burnout", category: "Wellbeing", minutes: 8, icon: "leaf",
    summary: "When effort stops paying off: recognising burnout and recovering from it.",
    tags: ["burnout", "burnt out", "exhausted", "overwhelmed", "tired", "no motivation", "drained"],
    looksLike: "Constant exhaustion, feeling detached or cynical about studies, and getting less done despite working longer.",
    psychology: "Burnout tends to follow long periods of high demand with too little recovery and control. Rest helps, but lasting recovery usually also needs changes to workload, boundaries and support.",
    example: "Tanvi juggles classes, a part-time job and club leadership. She starts dreading everything. Talking with her advisor, she drops one commitment and blocks one evening a week for rest — and slowly her energy returns.",
    takeaways: ["Protect real recovery time, not just “less work”.", "Look at which demands you can reduce, delegate or delay.", "Talk to someone — advisors and counsellors can help adjust workload."],
    seekHelp: seekHelpGeneral,
    reflect: "What’s one demand you could reduce or pause, even for a week?",
  },
  {
    id: "homesickness", title: "Homesickness", category: "Student life", minutes: 6, icon: "home",
    summary: "Missing home is a sign of attachment, not failure. Here’s how to settle in.",
    tags: ["homesick", "missing home", "family", "new city", "hostel", "first year", "moving away"],
    looksLike: "Missing familiar food, people and routines, feeling tearful in the evenings, or wanting to go home every weekend.",
    psychology: "Homesickness is very common, especially in the first months away. It reflects real attachments. It usually eases as new routines and relationships form, and staying in touch with home in moderation can help rather than hinder settling in.",
    example: "Neha calls home every night and feels worse afterwards. She switches to two longer calls a week and uses the evenings to explore the campus with hostel-mates. After a month, the new place starts to feel like hers.",
    takeaways: ["Build a few comforting routines in your new place.", "Stay connected to home, but leave room for new connections.", "Give it time — settling in often takes a whole semester."],
    seekHelp: seekHelpGeneral,
    reflect: "What’s one thing from home you could bring into your routine here?",
  },
  {
    id: "procrastination", title: "Procrastination", category: "Student life", minutes: 7, icon: "student",
    summary: "Procrastination is about feelings, not laziness. Here’s how to get started.",
    tags: ["procrastination", "procrastinating", "putting off", "lazy", "can't start", "deadline", "focus"],
    looksLike: "Cleaning your room instead of starting the essay, opening the document and switching tabs, or working only in last-minute panic.",
    psychology: "Procrastination is often a way to avoid uncomfortable feelings — boredom, confusion, fear of not doing it well. Making the first step tiny and the task concrete lowers that discomfort enough to begin.",
    example: "Faced with a 3,000-word essay, Varun writes nothing for a week. He sets a timer for ten minutes to “write the worst first paragraph possible”. He ends up writing for an hour.",
    takeaways: ["Shrink the first step: “open the file and write one sentence”.", "Use short timed blocks (10–25 minutes).", "Be curious about the feeling you’re avoiding, rather than judging yourself."],
    seekHelp: seekHelpGeneral,
    reflect: "What feeling shows up just before you put something off?",
  },
  {
    id: "impostor-feelings", title: "Impostor Feelings", category: "Growth", minutes: 7, icon: "spark",
    summary: "Feeling like a fraud despite your achievements? You’re far from alone.",
    tags: ["impostor", "imposter syndrome", "fraud", "not good enough", "self doubt", "confidence"],
    looksLike: "Believing you got in by luck, fearing you’ll be “found out”, or dismissing praise as people being nice.",
    psychology: "Impostor feelings are especially common in new or high-achieving environments. They often come from comparing your inside (doubts) with others’ outsides (confidence). Talking about them openly often reveals how widespread they are.",
    example: "In her new research lab, Leela is sure everyone else understands more. When she admits her doubts to a senior student, they laugh kindly: “I felt exactly the same in my first year.”",
    takeaways: ["Keep a record of feedback and achievements to look back on.", "Share the feeling with someone you trust — it loses power when spoken.", "Treat not knowing as part of learning, not proof you don’t belong."],
    seekHelp: seekHelpGeneral,
    reflect: "What evidence do you have that you belong where you are?",
  },
];

export const articleCategories = ["All topics", "Self-awareness", "Relationships", "Wellbeing", "Growth", "Student life"] as const;

/** Search across title, summary, category and tags (synonyms such as “can't sleep” or “imposter”). */
export function searchArticles(query: string, category: string) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return articles.filter((article) => {
    if (category !== "All topics" && article.category !== category) return false;
    if (!terms.length) return true;
    const haystack = `${article.title} ${article.summary} ${article.category} ${article.tags.join(" ")}`.toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
}
