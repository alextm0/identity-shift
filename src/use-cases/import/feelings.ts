export const FEELING_GROUPS = ["high-pleasant", "low-pleasant", "high-unpleasant", "low-unpleasant"] as const;
export type FeelingGroup = (typeof FEELING_GROUPS)[number];

export const GROUP_LABELS: Record<FeelingGroup, string> = {
  "high-pleasant": "Pleasant, high energy",
  "low-pleasant": "Pleasant, low energy",
  "high-unpleasant": "Unpleasant, high energy",
  "low-unpleasant": "Unpleasant, low energy",
};

/** Words people use for how they feel, in four groups by energy and pleasantness. */
const WORDS: Record<FeelingGroup, string> = {
  "high-pleasant": `absorbed, accomplished, adventurous, alive, amazed, amused, awe, blissful, cheerful, confident,
    challenged, curious, delighted, determined, eager, ecstatic, elated, empowered, energised, energized, engaged, enthusiastic, euphoric,
    excited, exhilarated, focused, fun, glad, happy, hopeful, hyped, inspired, interested, joyful, lively, motivated, optimistic,
    passionate, playful, pleased, pleasant, productive, proud, strong, successful, surprised, thrilled, up, upbeat, wonder, giddy`,
  "low-pleasant": `accepted, appreciated, at ease, balanced, calm, carefree, chill, chilled, comfortable, comforted, compassionate, connected,
    content, empathetic, fulfilled, good, grateful, grounded, loved, loving, mellow, mindful, moved, okay, ok, patient, peaceful,
    present, reflective, relaxed, relieved, respected, rested, safe, satisfied, secure, sentimental, serene, supported, sympathetic, tender,
    thankful, thoughtful, touched, tranquil, trusting, understood, valued, warm, wistful, nostalgic`,
  "high-unpleasant": `afraid, agitated, alarmed, angry, annoyed, anxious, apprehensive, concerned, confused, contempt, disgusted,
    embarrassed, enraged, envious, fomo, frightened, frustrated, furious, guarded, hectic, humiliated, impassioned, impatient, insecure,
    irate, irritated, jealous, jittery, livid, nervous, overwhelmed, panicked, peeved, perplexed, petrified, pressured, provoked, rejected,
    repulsed, resentful, restless, scared, self-conscious, shaken, shocked, stressed, stunned, tense, terrified, threatened, troubled,
    uneasy, uncertain, under pressure, vulnerable, worried, wound up`,
  "low-unpleasant": `abandoned, alienated, alone, apathetic, ashamed, betrayed, bored, bummed, burned out, burnt out, crushed, dejected, depleted,
    depressed, desolate, despairing, despondent, devastated, disappointed, disconnected, discontented, discouraged, disengaged, disgruntled,
    disheartened, disillusioned, dissatisfied, down, drained, empty, excluded, exhausted, fatigued, forlorn, glum, grief, guilty, heartbroken,
    helpless, homesick, hopeless, hurt, inadequate, inferior, isolated, lethargic, listless, lonely, lost, low, meh, melancholic, miserable,
    morose, mournful, neglected, numb, pessimistic, regretful, remorseful, sad, sleepy, sluggish, spent, sullen, tired, trapped,
    unappreciated, unhappy, unmotivated, unwanted, useless, weary, worn out, worthless`,
};

const GROUP_OF = new Map<string, FeelingGroup>(
  FEELING_GROUPS.flatMap((group) => WORDS[group].split(",").map((word) => [word.trim().replace(/\s+/g, " "), group] as const))
);

/** The group of one word. Null for a word this list does not know: it is kept, and shown as not sorted. */
export const feelingGroup = (word: string): FeelingGroup | null => GROUP_OF.get(word.trim().toLowerCase()) ?? null;

export const isPleasant = (group: FeelingGroup) => group === "high-pleasant" || group === "low-pleasant";
