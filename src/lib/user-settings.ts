import { z } from "zod";
import { FINISH_HOURS } from "@/use-cases/evening";
import { PROMISE_VIEWS } from "./promise-look";
import { CHOICES, DEFAULT_TONES } from "./sound/sounds";

export const LATEST_DAY_START = 8;

const isDay = (key: string) => {
  const time = Date.parse(`${key}T10:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(key) && !Number.isNaN(time) && new Date(time).toISOString().startsWith(key);
};
const DaySchema = z.string().refine(isDay, { message: "Choose a day" });

export const MAX_VACATION_NAME = 60;

/** From the first to the last day, both included, YYYY-MM-DD, and what the person calls it. */
export const DayRangeSchema = z.object({ from: DaySchema, to: DaySchema, name: z.string().trim().max(MAX_VACATION_NAME).optional() })
  .refine(({ from, to }) => from <= to, { message: "The last day has to come after the first." });
export type DayRange = z.infer<typeof DayRangeSchema>;

/** How the app works for one person. Kept with the account, so every device follows. */
export const UserSettingsSchema = z.object({
  /** Before this hour, it is still yesterday. */
  dayStartsAt: z.number().int().min(0).max(LATEST_DAY_START),
  /** From this hour, Today offers to finish the day. */
  finishFrom: z.number().int().min(FINISH_HOURS[0]).max(23),
  /** Chosen once for all cards. Each promise has its own choice now, and this only stands in for one that was never made. */
  view: z.enum(PROMISE_VIEWS),
  /** "widgets" is the look of January 2027, "dusk" the same on a dusk sky. The one before them stays as "classic". */
  look: z.enum(["widgets", "dusk", "classic"]),
  showStreaks: z.boolean(),
  showLapses: z.boolean(),
  /** Was `showGoals`, on for everyone. A new name, because saving any setting stores them all, and the old choice was nobody's. */
  goalOnCard: z.boolean(),
  showWords: z.boolean(),
  keptLast: z.boolean(),
  celebrate: z.boolean(),
  sounds: z.boolean(),
  /** Which sound plays when. */
  tones: z.object({
    kept: z.enum(CHOICES.kept),
    takenBack: z.enum(CHOICES.takenBack),
    dayDone: z.enum(CHOICES.dayDone),
    timerDone: z.enum(CHOICES.timerDone),
  }),
  /** Days on which nothing is owed. They have their own action, because the past ones can never change. */
  daysOff: z.array(DayRangeSchema),
  /** Which Wheel of Life template to use in yearly reviews: classic (8 areas) or Spark / Reset (10 areas). */
  wheelPreset: z.enum(['classic', 'spark']),
  /** Show longer Quarterly Quest (12 weeks) and 100-day Consistency Challenge durations when starting an experiment. */
  questLengths: z.boolean(),
});
export type UserSettings = z.infer<typeof UserSettingsSchema>;

export const DEFAULT_SETTINGS: UserSettings = {
  dayStartsAt: 0,
  finishFrom: 19,
  view: "days",
  look: "widgets",
  showStreaks: true,
  showLapses: true,
  goalOnCard: false,
  showWords: true,
  keptLast: false,
  celebrate: true,
  sounds: true,
  tones: DEFAULT_TONES,
  daysOff: [],
  wheelPreset: 'classic',
  questLengths: false,
};

/** Reads any stored value. Whatever is missing or broken gets its default. */
export function readSettings(stored: unknown): UserSettings {
  const raw = stored && typeof stored === "object" ? (stored as Record<string, unknown>) : {};
  return Object.fromEntries(
    Object.entries(UserSettingsSchema.shape).map(([key, schema]) => {
      const value = schema.safeParse(raw[key]);
      return [key, value.success ? value.data : DEFAULT_SETTINGS[key as keyof UserSettings]];
    })
  ) as UserSettings;
}
