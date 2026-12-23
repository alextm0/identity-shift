import type { DailyLog, PromiseLog, SprintWithDetails } from "@/lib/types";
import { sprintsOnDay } from "./day";
import { calculateWeeklySummary, type WeeklySummary } from "./weekly-summary";

/** The experiments that ran on at least one of these days, in the order they ran. */
export const sprintsOfWeek = (sprints: SprintWithDetails[], keys: string[]): SprintWithDetails[] =>
  [...new Set(keys.flatMap((key) => sprintsOnDay(sprints, key)))];

/** One week over every experiment that ran in it: one can end and the next one start in the same week. */
export function calculateWeekTotal(logs: DailyLog[], ran: SprintWithDetails[], promiseLogs: PromiseLog[], now: Date): WeeklySummary | null {
  return ran.length > 0 ? calculateWeeklySummary(logs, ran, promiseLogs, now) : null;
}
