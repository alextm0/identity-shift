import { isRealDay } from "@/lib/validators/import";
import { z } from "zod";
import type { HabitRow } from "@/lib/validators/import";
import { ImportError } from "./import-error";

export const GRIT = "grit";

const GritFile = z.object({
  habits: z.array(z.object({
    id: z.union([z.string(), z.number()]),
    name: z.string(),
    type: z.string(),
    unit: z.string().nullish(),
    days: z.array(z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      count: z.number().nullish(),
      goal: z.number().nullish(),
      state: z.string(),
      logs: z.array(z.unknown()).nullish(),
      notes: z.array(z.object({ content: z.string().nullish() })).nullish(),
    })).nullish(),
  })),
});
type GritHabit = z.infer<typeof GritFile>["habits"][number];
type GritDay = NonNullable<GritHabit["days"]>[number];

const KINDS: Record<string, HabitRow["kind"]> = { good: "do", todo: "do", bad: "avoid", track: "track" };

/**
 * What the person said about a day. Null when they said nothing: Grit fills those days in by itself,
 * "missed" for a good habit and "completed" for a bad one, and that proves nothing.
 */
function stateOf(kind: HabitRow["kind"], day: GritDay): HabitRow["state"] | null {
  if (day.state === "failed") return "missed";
  if (day.state === "skipped") return "skipped";
  const marked = Boolean(day.logs?.length);
  if (!marked) return day.notes?.length ? "noted" : null;
  if (kind === "track") return "tracked";
  if (kind === "avoid") return day.state === "missed" ? "missed" : "kept";
  const reached = day.state === "completed" || (day.count ?? 0) >= (day.goal || 1);
  return reached ? "kept" : "partly";
}

/** The days that were marked in Grit. Their dates already follow the hour at which a day starts there. */
export function readGrit(text: string): { rows: HabitRow[]; left: number } {
  let file;
  try {
    file = GritFile.safeParse(JSON.parse(text));
  } catch {
    file = null;
  }
  if (!file?.success) throw new ImportError("This is not a Grit export. Pick the JSON file that Grit makes.");

  let left = 0;
  const rows = file.data.habits.flatMap((habit) => {
    const kind = KINDS[habit.type] ?? "do";
    return (habit.days ?? []).flatMap((day): HabitRow[] => {
      const state = isRealDay(day.date) ? stateOf(kind, day) : null;
      if (!state) {
        left += 1;
        return [];
      }
      const note = (day.notes ?? []).map((n) => n.content?.trim()).filter(Boolean).join("\n\n");
      return [{
        externalId: `${habit.id}:${day.date}`,
        habit: habit.name.trim().slice(0, 200) || "Unnamed",
        kind,
        day: day.date,
        state,
        amount: day.count ?? null,
        goal: day.goal ?? null,
        unit: habit.unit ?? null,
        note: note.slice(0, 5000) || null,
      }];
    });
  });
  if (rows.length === 0) throw new ImportError("No day in this file was marked in Grit.");
  return { rows: rows.sort((a, b) => a.day.localeCompare(b.day)), left };
}
