import { addDays, addWeeks, startOfWeek } from "date-fns";
import { commitmentInWindow } from "./commitments";
import { localKey, localWindow } from "./promise-days";
import type { PromisePart } from "./streaks";

export interface KeptTotal {
  kept: number;
  target: number;
  /** Null when nothing was promised. */
  percent: number | null;
}

/** Kept against promised in a range, week by week, so extra in one week never hides a miss in another. */
export function keptTotal(parts: PromisePart[], kept: Map<string, Set<string>>, from: Date, to: Date): KeptTotal {
  let done = 0;
  let target = 0;
  for (let monday = startOfWeek(from, { weekStartsOn: 1 }); monday <= to; monday = addWeeks(monday, 1)) {
    const start = monday < from ? from : monday;
    const sunday = addDays(monday, 6);
    const end = sunday > to ? to : sunday;
    for (const { promise, sprint } of parts) {
      const owed = commitmentInWindow(promise, start, end, localWindow(sprint));
      const count = [...(kept.get(promise.id) ?? [])].filter((key) => key >= localKey(start) && key <= localKey(end)).length;
      target += owed;
      done += Math.min(count, owed);
    }
  }
  return { kept: done, target, percent: target > 0 ? Math.round((done / target) * 100) : null };
}
