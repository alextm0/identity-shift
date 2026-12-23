import { z } from "zod";
import { PROMISE_VIEWS } from "./promise-look";

export const LATEST_DAY_START = 7;

/** How the app works for one person. Kept with the account, so every device follows. */
export const UserSettingsSchema = z.object({
  /** Before this hour, it is still yesterday. */
  dayStartsAt: z.number().int().min(0).max(LATEST_DAY_START),
  /** How a card shows its record, unless the promise has its own choice. */
  view: z.enum(PROMISE_VIEWS),
  showStreaks: z.boolean(),
  showLapses: z.boolean(),
  showGoals: z.boolean(),
  showWords: z.boolean(),
  keptLast: z.boolean(),
  celebrate: z.boolean(),
  sounds: z.boolean(),
});
export type UserSettings = z.infer<typeof UserSettingsSchema>;

export const DEFAULT_SETTINGS: UserSettings = {
  dayStartsAt: 0,
  view: "days",
  showStreaks: true,
  showLapses: true,
  showGoals: true,
  showWords: true,
  keptLast: false,
  celebrate: true,
  sounds: true,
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
