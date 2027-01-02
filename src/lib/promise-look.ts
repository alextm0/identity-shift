import { z } from "zod";

/** The colours are in globals.css, under [data-hue]. */
export const PROMISE_COLORS = [
  "green", "blue", "violet", "orange", "pink", "teal", "yellow", "cyan", "red", "grey",
] as const;
export type PromiseColor = (typeof PROMISE_COLORS)[number];

export const PROMISE_ICONS = [
  "target", "pen", "book", "dumbbell", "run", "bike", "walk", "heart", "moon", "sun", "bed", "alarm",
  "phone", "water", "coffee", "apple", "salad", "pill", "brain", "study", "code", "work", "timer", "music",
  "art", "language", "money", "home", "people", "chat", "leaf", "trophy",
] as const;
export type PromiseIconName = (typeof PROMISE_ICONS)[number];

export const PROMISE_VIEWS = ["days", "grid", "weeks", "week", "none"] as const;
export type PromiseView = (typeof PROMISE_VIEWS)[number];

export interface PromiseLook {
  color: PromiseColor;
  icon: PromiseIconName;
  /** Null follows the setting for all promises. */
  view: PromiseView | null;
}

export const PromiseLookSchema = z.object({
  promiseId: z.string().uuid(),
  color: z.enum(PROMISE_COLORS),
  icon: z.enum(PROMISE_ICONS),
  view: z.enum(PROMISE_VIEWS).nullable(),
});

/** Words that give away what a promise is about, in the order they are tried. */
const HINTS: [RegExp, PromiseIconName][] = [
  [/\b(phone|screen|scroll\w*|instagram|tiktok|youtube|social media)\b/, "phone"],
  [/\b(gym|lift\w*|workout|weights|push-?ups?|pull-?ups?|strength|train\w*|exercis\w*)\b/, "dumbbell"],
  [/\b(run|runs|running|jog\w*)\b/, "run"],
  [/\b(bike|cycl\w*)\b/, "bike"],
  [/\b(walk\w*|steps|hik\w*)\b/, "walk"],
  [/\b(vitamins?|creatine|pills?|supplements?|medicine)\b/, "pill"],
  [/\b(water|hydrat\w*|shower)\b/, "water"],
  [/\b(coffee|caffeine|tea)\b/, "coffee"],
  [/\b(cook\w*|salad|protein|veg\w*)\b/, "salad"],
  [/\b(eat\w*|meals?|fruit|sugar|breakfast|lunch|dinner)\b/, "apple"],
  [/\b(journal\w*|writ\w*|pages by hand|diary|wins?)\b/, "pen"],
  [/\b(read\w*|books?|pages?)\b/, "book"],
  [/\b(wake\w*|woke|alarm)\b/, "alarm"],
  [/\b(sleep\w*|bed|asleep)\b/, "bed"],
  [/\b(meditat\w*|breath\w*|mindful\w*)\b/, "brain"],
  [/\b(cod(e|ing)|program\w*|leetcode|commit)\b/, "code"],
  [/\b(study\w*|thesis|learn\w*|course|lecture|exam|homework)\b/, "study"],
  [/\b(deep work|focus\w*|pomodoro)\b/, "timer"],
  [/\b(language|english|german|french|spanish|duolingo)\b/, "language"],
  [/\b(sav(e|ing)|money|budget|spend\w*)\b/, "money"],
  [/\b(guitar|piano|music|sing\w*)\b/, "music"],
  [/\b(draw\w*|paint\w*|sketch\w*)\b/, "art"],
  [/\b(clean\w*|tidy|dishes|laundry)\b/, "home"],
  [/\b(call|text|talk\w*)\b/, "chat"],
  [/\b(friends?|family|mom|dad|parents)\b/, "people"],
  [/\b(work\w*|email|clients?|project)\b/, "work"],
];

/** Writing before breakfast is about writing, so the word that comes first decides. */
export function guessIcon(text: string): PromiseIconName {
  const plain = text.toLowerCase();
  let best: { at: number; icon: PromiseIconName } | null = null;
  for (const [words, icon] of HINTS) {
    const at = plain.search(words);
    if (at >= 0 && (!best || at < best.at)) best = { at, icon };
  }
  return best?.icon ?? "target";
}

const oneOf = <T extends string>(all: readonly T[], value: unknown) => all.find((item) => item === value);

/** What was chosen, and a sensible guess for the rest. `index` is the place of the promise in its experiment. */
export function promiseLook(
  promise: { text: string; color?: string | null; icon?: string | null; view?: string | null }, index: number
): PromiseLook {
  return {
    color: oneOf(PROMISE_COLORS, promise.color) ?? PROMISE_COLORS[index % PROMISE_COLORS.length],
    icon: oneOf(PROMISE_ICONS, promise.icon) ?? guessIcon(promise.text),
    view: oneOf(PROMISE_VIEWS, promise.view) ?? null,
  };
}
