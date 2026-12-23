import type { DailyLog, PromiseLog, SprintWithDetails } from "@/lib/types";
import { sprintOnDay } from "./day";
import { calculateWeeklySummary, type WeeklySummary } from "./weekly-summary";

/** The experiments that ran on at least one of these days, in the order they ran. */
export const sprintsOfWeek = (sprints: SprintWithDetails[], keys: string[]): SprintWithDetails[] =>
  [...new Set(keys.map((key) => sprintOnDay(sprints, key)).filter((s) => s !== undefined))];

/** One week over every experiment that ran in it. One can end and the next one start in the same week: both count. */
export function calculateWeekTotal(logs: DailyLog[], ran: SprintWithDetails[], promiseLogs: PromiseLog[], now: Date): WeeklySummary | null {
  const summaries = ran.map((sprint) => calculateWeeklySummary(logs, sprint, promiseLogs, now));
  if (summaries.length === 0) return null;
  const total = (of: (summary: WeeklySummary) => number) => summaries.reduce((sum, summary) => sum + of(summary), 0);
  return {
    ...summaries[0], // the units and the energy come from the logs, so they are the same in each
    prioritySummary: Object.assign({}, ...summaries.map((s) => s.prioritySummary)),
    goalSummaries: summaries.flatMap((s) => s.goalSummaries),
    totalPromisesKept: total((s) => s.totalPromisesKept),
    totalPromisesTarget: total((s) => s.totalPromisesTarget),
    promisesAtRisk: total((s) => s.promisesAtRisk),
  };
}
