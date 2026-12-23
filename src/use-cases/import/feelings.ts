export const FEELING_GROUPS = ["high-pleasant", "low-pleasant", "high-unpleasant", "low-unpleasant"] as const;
export type FeelingGroup = (typeof FEELING_GROUPS)[number];

export const GROUP_LABELS: Record<FeelingGroup, string> = {
  "high-pleasant": "Pleasant, high energy",
  "low-pleasant": "Pleasant, low energy",
  "high-unpleasant": "Unpleasant, high energy",
  "low-unpleasant": "Unpleasant, low energy",
};

/** How We Feel's own 144 words, 36 to a group, as it sorts them. */
const HOW_WE_FEEL: Record<FeelingGroup, string> = {
  "high-pleasant": `surprised, excited, energized, cheerful, pleasant, pleased, awe, determined, eager, curious, focused, playful, exhilarated,
    successful, enthusiastic, upbeat, alive, delighted, thrilled, amazed, joyful, happy, confident, wishful, elated, inspired,
    productive, motivated, engaged, hopeful, ecstatic, empowered, proud, optimistic, challenged, accomplished`,
  "low-pleasant": `calm, good, relaxed, sympathetic, mellow, carefree, at ease, thoughtful, chill, comfortable, peaceful, tranquil, understood,
    appreciated, compassionate, empathetic, balanced, thankful, respected, supported, included, content, safe, relieved,
    fulfilled, loved, valued, accepted, secure, satisfied, blissful, connected, grateful, moved, blessed, serene`,
  "high-unpleasant": `enraged, livid, furious, jealous, envious, contempt, terrified, irate, frightened, scared, repulsed, troubled, panicked,
    overwhelmed, anxious, angry, frustrated, worried, shocked, stressed, apprehensive, jittery, embarrassed, nervous,
    impassioned, annoyed, irritated, fomo, concerned, peeved, hyper, pressured, restless, confused, tense, uneasy`,
  "low-unpleasant": `disgusted, humiliated, pessimistic, guilty, depressed, miserable, trapped, ashamed, vulnerable, numb, hopeless, despair,
    insecure, lost, disconnected, excluded, alienated, glum, disheartened, disappointed, forlorn, spent, nostalgic, burned out,
    down, meh, sad, discouraged, lonely, exhausted, bored, tired, fatigued, disengaged, apathetic, helpless`,
};

/** Words How We Feel does not have, from anywhere else. Where these belong is our own call. */
const OTHERS: Record<FeelingGroup, string> = {
  "high-pleasant": `absorbed, adventurous, amused, energised, euphoric, fun, glad, hyped, interested, lively, passionate, strong, up, wonder,
    giddy`,
  "low-pleasant": `chilled, comforted, grounded, loving, mindful, okay, ok, patient, present, reflective, rested, sentimental, tender, touched,
    trusting, warm, wistful`,
  "high-unpleasant": `afraid, agitated, alarmed, guarded, hectic, impatient, perplexed, petrified, provoked, rejected, resentful, self-conscious,
    shaken, stunned, threatened, uncertain, under pressure, wound up`,
  "low-unpleasant": `abandoned, alone, betrayed, bummed, burnt out, crushed, dejected, depleted, desolate, despairing, despondent, devastated,
    discontented, disgruntled, disillusioned, dissatisfied, drained, empty, grief, heartbroken, homesick, hurt, inadequate,
    inferior, isolated, lethargic, listless, low, melancholic, morose, mournful, neglected, regretful, remorseful, sleepy,
    sluggish, sullen, unappreciated, unhappy, unmotivated, unwanted, useless, weary, worn out, worthless`,
};

const GROUP_OF = new Map<string, FeelingGroup>(
  [OTHERS, HOW_WE_FEEL].flatMap((list) =>
    FEELING_GROUPS.flatMap((group) => list[group].split(",").map((word) => [word.trim().replace(/\s+/g, " "), group] as const))
  )
);

/** The group of one word. Null for a word this list does not know: it is kept, and shown as not sorted. */
export const feelingGroup = (word: string): FeelingGroup | null => GROUP_OF.get(word.trim().toLowerCase()) ?? null;

export const isPleasant = (group: FeelingGroup) => group === "high-pleasant" || group === "low-pleasant";
