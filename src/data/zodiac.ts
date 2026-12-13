export const zodiacSigns = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"] as const;

export type ZodiacSign = (typeof zodiacSigns)[number];

export const zodiacInfo: Record<ZodiacSign, { symbol: string; element: string; traits: [string, string, string]; archetype: string; messages: [string, string, string] }> = {
  Aries: { symbol: "♈", element: "Fire", traits: ["Courage", "Initiative", "Honesty"], archetype: "Courage, initiative & fresh starts", messages: ["You can begin again without having every answer.", "Let your energy serve what matters to you today.", "A small brave step is still a meaningful step."] },
  Taurus: { symbol: "♉", element: "Earth", traits: ["Steadiness", "Patience", "Senses"], archetype: "Steadiness, patience & the senses", messages: ["There is strength in choosing a pace you can sustain.", "Let one comforting ordinary thing be enough for now.", "You are allowed to build slowly and steadily."] },
  Gemini: { symbol: "♊", element: "Air", traits: ["Curiosity", "Ideas", "Connection"], archetype: "Curiosity, ideas & connection", messages: ["Curiosity can open a door without requiring a decision.", "You may hold more than one thought while you work things out.", "A thoughtful conversation can start with one honest question."] },
  Cancer: { symbol: "♋", element: "Water", traits: ["Care", "Memory", "Belonging"], archetype: "Care, memory & belonging", messages: ["Care for yourself with the same gentleness you offer others.", "It is okay to make room for a feeling before acting on it.", "Belonging can include being fully yourself."] },
  Leo: { symbol: "♌", element: "Fire", traits: ["Warmth", "Expression", "Generosity"], archetype: "Warmth, expression & generosity", messages: ["Your presence matters even when you are not performing.", "Let yourself enjoy a small thing without earning it.", "Sharing your creativity can begin privately, just for you."] },
  Virgo: { symbol: "♍", element: "Earth", traits: ["Care", "Craft", "Attention"], archetype: "Care, craft & thoughtful attention", messages: ["Progress does not require perfect conditions.", "Choose one manageable thing and let the rest wait.", "Your worth is larger than what you complete today."] },
  Libra: { symbol: "♎", element: "Air", traits: ["Balance", "Beauty", "Perspective"], archetype: "Balance, creativity & thoughtful connection", messages: ["Your voice and your pace both deserve respect.", "You can care about harmony while still naming what you need.", "A balanced choice can include your own wellbeing."] },
  Scorpio: { symbol: "♏", element: "Water", traits: ["Depth", "Privacy", "Resolve"], archetype: "Depth, privacy & quiet resolve", messages: ["You can share only what feels safe to share.", "A quiet boundary is still a boundary.", "Change can happen privately, one choice at a time."] },
  Sagittarius: { symbol: "♐", element: "Fire", traits: ["Wonder", "Learning", "Possibility"], archetype: "Wonder, learning & possibility", messages: ["You can explore a possibility without committing to it yet.", "Learning something new is progress even when it is small.", "Let hope be gentle rather than demanding."] },
  Capricorn: { symbol: "♑", element: "Earth", traits: ["Commitment", "Practice", "Structure"], archetype: "Commitment, practice & steady structure", messages: ["Rest can be part of a sustainable plan.", "You do not have to carry every responsibility alone.", "One kind step counts, even if it is not the whole plan."] },
  Aquarius: { symbol: "♒", element: "Air", traits: ["Originality", "Ideas", "Community"], archetype: "Originality, ideas & community", messages: ["Your different perspective is welcome here.", "Connection can begin with shared curiosity.", "You can make space for belonging and individuality."] },
  Pisces: { symbol: "♓", element: "Water", traits: ["Imagination", "Sensitivity", "Compassion"], archetype: "Imagination, sensitivity & compassion", messages: ["Your imagination can be a gentle place to rest.", "Sensitivity is information; you choose what to do with it.", "Offer yourself compassion before asking for certainty."] },
};

export function zodiacFromBirthDate(value: string): ZodiacSign | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [, y, m, d] = match;
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  if (date.getFullYear() !== Number(y) || date.getMonth() !== Number(m) - 1 || date.getDate() !== Number(d) || date > new Date()) return null;
  const monthDay = Number(m) * 100 + Number(d);
  if (monthDay >= 321 && monthDay <= 419) return "Aries";
  if (monthDay >= 420 && monthDay <= 520) return "Taurus";
  if (monthDay >= 521 && monthDay <= 620) return "Gemini";
  if (monthDay >= 621 && monthDay <= 722) return "Cancer";
  if (monthDay >= 723 && monthDay <= 822) return "Leo";
  if (monthDay >= 823 && monthDay <= 922) return "Virgo";
  if (monthDay >= 923 && monthDay <= 1022) return "Libra";
  if (monthDay >= 1023 && monthDay <= 1121) return "Scorpio";
  if (monthDay >= 1122 && monthDay <= 1221) return "Sagittarius";
  if (monthDay >= 1222 || monthDay <= 119) return "Capricorn";
  if (monthDay <= 218) return "Aquarius";
  return "Pisces";
}
