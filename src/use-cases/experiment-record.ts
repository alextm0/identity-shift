import { addDays } from "date-fns";
import { dayKey } from "@/lib/date-utils";
import { isPromiseScheduledForDay } from "@/lib/scoring";
import type { SprintWithDetails } from "@/lib/types";
import { isAvoid, isThere } from "./commitments";
import type { DayPromiseState, DayRecord } from "./days";
import { localDay, localKey } from "./promise-days";
import { sameKey, samePromises } from "./streaks";

export type ExperimentDayState = DayPromiseState | "off" | "ahead";

export interface ExperimentPromise {
  id: string;
  text: string;
  avoid: boolean;
  weekly: boolean;
  weeklyTarget: number;
  color: string;
  /** One for each day from the first to the last one planned. */
  days: { key: string; state: ExperimentDayState; owed: boolean }[];
  kept: number;
  /** Days that were owed and are decided: kept, missed or never recorded. */
  due: number;
  unknown: number;
  /** YYYY-MM-DD, when it was put away. */
  archivedOn: string | null;
}

/**
 * What the record says about one experiment, promise by promise. `end` is its last day, which for one that was
 * ended early is the day on which it was ended. Days after it, or after today, are still ahead or never were.
 */
export function experimentRecord(sprint: SprintWithDetails, days: DayRecord[], today: string) {
  const first = dayKey(sprint.startDate);
  const last = dayKey(sprint.endDate);
  const keys: string[] = [];
  for (let date = localDay(first); localKey(date) <= last; date = addDays(date, 1)) keys.push(localKey(date));
  const byKey = new Map(days.map((day) => [day.key, day]));

  const parts = sprint.goals.flatMap((goal) => goal.promises.map((promise) => ({ promise, sprint })));
  const promises: ExperimentPromise[] = samePromises(parts).map((same) => {
    const { promise } = same[same.length - 1];
    const weekly = promise.type === "weekly";
    let color = "violet";
    const record = keys.map((key) => {
      // A weekly promise is owed on no day in particular
      const owed = !weekly && same.some(({ promise: part }) => isThere(part, key) && isPromiseScheduledForDay(part.scheduleDays, localDay(key)));
      if (key > today) return { key, owed, state: "ahead" as const };
      const found = byKey.get(key)?.promises.find((p) => p.same === sameKey(promise));
      if (found) color = found.color;
      return { key, owed, state: found?.state ?? ("off" as const) };
    });
    const count = (state: ExperimentDayState) => record.filter((day) => day.state === state).length;
    return {
      id: promise.id, text: promise.text, avoid: isAvoid(promise), weekly, weeklyTarget: promise.weeklyTarget ?? 3, color,
      days: record, kept: count("kept"), due: count("kept") + count("missed") + count("unknown"), unknown: count("unknown"),
      archivedOn: promise.archivedOn ?? null,
    };
  });

  return {
    first,
    last,
    length: keys.length,
    /** 0 before the first day. */
    day: today < first ? 0 : Math.min(keys.length, keys.filter((key) => key <= today).length),
    promises,
  };
}

export type ExperimentRecord = ReturnType<typeof experimentRecord>;

/** The question an experiment tests. Before it had its own place, it was kept as the title of the first goal. */
export function questionOf(sprint: SprintWithDetails & { question?: string | null }, goalTexts: string[] = []): string {
  if (sprint.question != null) return sprint.question;
  const title = sprint.goals[0]?.goalText ?? "";
  const repeats = [sprint.name, ...goalTexts, ...sprint.goals.flatMap((goal) => goal.promises.map((p) => p.text.slice(0, 80)))];
  return repeats.includes(title) ? "" : title;
}
