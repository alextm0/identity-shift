import { z } from "zod";

const word = z.string().trim().min(1).max(120);
/** A day that exists, from 2000 on and not later than tomorrow anywhere on earth. */
export function isRealDay(value: string): boolean {
  const at = new Date(`${value}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === value
    && value >= "2000-01-01" && at.getTime() <= Date.now() + 2 * 86_400_000;
}
const day = z.string().refine(isRealDay, "That is not a day that can be brought in");
const externalId = z.string().min(1).max(120);
const note = z.string().max(5000).nullable();
const amount = z.number().finite().min(0).max(1_000_000).nullable();

/** One check-in, as it is read from a file and as it is saved. */
export const FeelingRowSchema = z.object({
  externalId,
  day,
  at: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
  feelings: z.array(word).min(1).max(20),
  people: z.array(word).max(50),
  places: z.array(word).max(50),
  events: z.array(word).max(50),
  note,
  sleepHours: amount,
  exerciseMin: amount,
  meditationMin: amount,
  steps: amount,
});
export type FeelingRow = z.infer<typeof FeelingRowSchema>;

/** One day that was marked in another habit app. "noted" has words, but no answer. */
export const HabitRowSchema = z.object({
  externalId,
  habit: z.string().min(1).max(200),
  kind: z.enum(["do", "avoid", "track"]),
  day,
  state: z.enum(["kept", "partly", "missed", "skipped", "tracked", "noted"]),
  amount: z.number().finite().min(-1_000_000).max(1_000_000).nullable(),
  goal: z.number().finite().min(-1_000_000).max(1_000_000).nullable(),
  unit: z.string().max(40).nullable(),
  note,
});
export type HabitRow = z.infer<typeof HabitRowSchema>;

export const IMPORT_SOURCES = ["how-we-feel", "grit"] as const;
export type ImportSource = (typeof IMPORT_SOURCES)[number];

/** A big file is saved in parts of this many rows. */
export const IMPORT_ROWS = 200;
export const ImportFeelingsSchema = z.object({ rows: z.array(FeelingRowSchema).min(1).max(IMPORT_ROWS) });
export const ImportHabitsSchema = z.object({ rows: z.array(HabitRowSchema).min(1).max(IMPORT_ROWS) });
export const RemoveImportSchema = z.object({ source: z.enum(IMPORT_SOURCES) });
