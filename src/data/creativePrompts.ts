/**
 * Curated starting points for Creative Space. Short, specific and student-friendly — they
 * replace the large research datasets the page used to download (21 MB) just to show one prompt.
 */
export type CreativeMedium = "image" | "music" | "story";

export const creativePrompts: Record<CreativeMedium, string[]> = {
  image: [
    "A quiet library at golden hour, dust floating in the light, a single open book on a wooden desk, soft watercolor",
    "A tiny paper boat sailing across a puddle that reflects a city skyline, dreamy pastel illustration",
    "My desk the night before exams, but every object is softly glowing like a constellation, cozy digital painting",
    "A lighthouse made of stacked books on a calm sea at dawn, gentle storybook style",
    "Two friends sharing headphones on a train window seat, rain streaks outside, warm cinematic light",
    "A garden growing out of an old teacup, tiny bees and morning dew, detailed botanical illustration",
    "A hillside town in the monsoon, colorful umbrellas, reflections on wet stone steps, impressionist style",
    "A cat sleeping on a pile of lecture notes under a desk lamp, cozy gouache illustration",
    "The feeling of finally finishing an assignment, drawn as a sunrise over a quiet campus, soft gradients",
    "A floating island with a single tree and a swing, clouds below, calm sunset palette",
    "A hand-drawn map of my comfort places: a tea stall, a bookstore, a rooftop at dusk, whimsical ink and wash",
    "A koi pond seen from above with lotus leaves shaped like hearts, minimalist Japanese-inspired art",
    "An old bicycle leaning against a blue wall covered in bougainvillea, sunlit, vibrant but gentle",
    "A night sky over a hostel rooftop, fairy lights, friends' silhouettes, warm and nostalgic",
    "A mountain path in mist with small lanterns guiding the way, peaceful and hopeful mood",
    "A cozy reading nook built inside a giant hollow tree, soft light, children's book illustration",
  ],
  music: [
    "A hopeful song about walking home after my last exam, the sky turning pink",
    "A gentle lullaby for a friend who is far from home",
    "An upbeat song about small wins: making my bed, drinking water, sending that email",
    "A rainy-day song about staying in with tea and a good book",
    "A song about the first week of college: nervous, excited, and finding my people",
    "A slow acoustic song about missing my family's kitchen and the smell of home cooking",
    "An anthem about starting again after a hard semester",
    "A song about late-night talks with a roommate that turned into friendship",
    "A calm song about breathing slowly when everything feels too fast",
    "A song about the train journey home for the holidays, watching fields go by",
    "A playful song about procrastinating and then finally getting it done",
    "A song of thanks to a teacher who believed in me",
    "A soft song about being proud of how far I've come, even if no one else noticed",
    "A monsoon song about puddles, chai and laughing with friends",
  ],
  story: [
    "A student discovers a hidden room in the campus library where every book is about someone they'll meet",
    "Two strangers keep leaving notes for each other in the margins of the same borrowed book",
    "On the night before a big exam, the power goes out in the hostel and everyone ends up on the roof",
    "A homesick first-year finds an old recipe card in a secondhand cookbook and decides to cook it",
    "A shy musician agrees to play one song at the college fest and everything goes wrong, then right",
    "A grandmother teaches her grandchild to fly a kite on the last day of summer holidays",
    "A lost dog follows a student to every class for a week, and the whole campus tries to find its owner",
    "A student writes letters to their future self and, one day, receives a reply",
    "Best friends who drifted apart meet again at a railway station during a delayed train",
    "A night-shift tea seller notices the same tired student every night and decides to help",
    "A girl who is afraid of water signs up for swimming lessons with her younger brother",
    "A group project goes badly until the team discovers they all secretly love the same old cartoon",
    "A student volunteers at an animal shelter and learns something about patience",
    "A quiet boy starts a tiny garden on the hostel balcony, and slowly the whole floor joins in",
  ],
};

/** A random suggestion that differs from the current one. */
export function surprisePrompt(medium: CreativeMedium, current = ""): string {
  const options = creativePrompts[medium].filter((prompt) => prompt !== current);
  return options[Math.floor(Math.random() * options.length)] ?? creativePrompts[medium][0];
}

/** Limits enforced by the API (see server/creative.mjs). */
export const promptLimits: Record<CreativeMedium, { min: number; max: number }> = {
  image: { min: 20, max: 1600 }, // the API adds style direction within its 2,048-character limit
  music: { min: 3, max: 4000 },
  story: { min: 3, max: 4000 },
};
