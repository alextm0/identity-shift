import type { DailyLog, PromiseLog, SprintWithDetails } from "@/lib/types";
import { sprintsOnDay } from "./day";
import { keptTotal } from "./kept-total";
import { keptDays, localDay } from "./promise-days";
import { calculateWeeklySummary, type WeeklySummary } from "./weekly-summary";

/** The experiments that ran on at least one of these days, in the order they ran. */
export const sprintsOfWeek = (sprints: SprintWithDetails[], keys: string[]): SprintWithDetails[] =>
  [...new Set(keys.flatMap((key) => sprintsOnDay(sprints, key)))];

/**
 * One week over every experiment that ran in it: one can end and the next one start in the same week.
 * `keys` are its seven days, Monday first. The totals follow the same rule as Statistics.
 */
export function calculateWeekTotal(logs: DailyLog[], ran: SprintWithDetails[], promiseLogs: PromiseLog[], keys: string[], now: Date): WeeklySummary | null {
  const summaries = ran.map((sprint) => calculateWeeklySummary(logs, sprint, promiseLogs, now));
  if (summaries.length === 0) return null;
  const parts = ran.flatMap((sprint) => sprint.goals.flatMap((goal) => goal.promises.map((promise) => ({ promise, sprint }))));
  const { kept, target } = keptTotal(parts, keptDays(promiseLogs), localDay(keys[0]), localDay(keys[keys.length - 1]));
  return {
    ...summaries[0], // the units and the energy come from the logs, so they are the same in each
    prioritySummary: Object.assign({}, ...summaries.map((s) => s.prioritySummary)),
    goalSummaries: summaries.flatMap((s) => s.goalSummaries),
    totalPromisesKept: kept,
    totalPromisesTarget: target,
    promisesAtRisk: summaries.reduce((sum, s) => sum + s.promisesAtRisk, 0),
  };
}
