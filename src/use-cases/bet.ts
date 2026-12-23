import { addDays } from "date-fns";
import type { ExperimentPromise, ExperimentRecord } from "./experiment-record";

interface BetPromise {
  type: string;
  scheduleDays?: number[] | null;
  weeklyTarget?: number | null;
}

/** The number of days a bet is made out of: those with something due, or the times planned when all are weekly. */
export function betScale(promises: BetPromise[], weeks: number, firstDay: Date): number {
  const daily = promises.filter((p) => p.type !== "weekly");
  if (daily.length === 0) return Math.min(weeks * 7, weeks * Math.max(0, ...promises.map((p) => p.weeklyTarget ?? 3)));
  return Array.from({ length: weeks * 7 }, (_, i) => addDays(firstDay, i).getDay())
    .filter((weekday) => daily.some((p) => !p.scheduleDays?.length || p.scheduleDays.includes(weekday))).length;
}

/**
 * The days that count towards a bet: everything due that day was kept. A promise for some times a week is due on no
 * day in particular, so it only counts when the experiment has nothing else.
 */
export function daysKept(record: Pick<ExperimentRecord, "promises">): number {
  const daily = record.promises.filter((p) => !p.weekly);
  const counted: ExperimentPromise[] = daily.length > 0 ? daily : record.promises;
  const length = counted[0]?.days.length ?? 0;
  let kept = 0;
  for (let i = 0; i < length; i++) {
    const due = counted.map((p) => p.days[i].state).filter((state) => state !== "off" && state !== "ahead");
    const counts = daily.length > 0 ? due.length > 0 && due.every((state) => state === "kept") : due.includes("kept");
    if (counts) kept++;
  }
  return kept;
}

/** How far the bets were from the record, when there are enough to say. Above zero means too hopeful. */
export function calibration(bets: { bet: number; kept: number }[]): { off: number; lean: number } | null {
  if (bets.length < 2) return null;
  const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  return { off: Math.round(mean(bets.map((b) => Math.abs(b.bet - b.kept)))), lean: Math.round(mean(bets.map((b) => b.bet - b.kept))) };
}
