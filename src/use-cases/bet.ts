import { addDays } from "date-fns";
import type { ExperimentPromise, ExperimentRecord } from "./experiment-record";

interface BetPromise {
  type: string;
  scheduleDays?: number[] | null;
  weeklyTarget?: number | null;
}

/** The number of days a bet is made out of: those with something due, or the times planned when all are weekly. */
export function betScale(promises: BetPromise[], weeks: number, firstDay: Date, exactDays?: number): number {
  const totalDays = exactDays ?? weeks * 7;
  const effectiveWeeks = Math.ceil(totalDays / 7);
  const daily = promises.filter((p) => p.type !== "weekly");
  if (daily.length === 0) return Math.min(totalDays, effectiveWeeks * Math.max(0, ...promises.map((p) => p.weeklyTarget ?? 3)));
  return Array.from({ length: totalDays }, (_, i) => addDays(firstDay, i).getDay())
    .filter((weekday) => daily.some((p) => !p.scheduleDays?.length || p.scheduleDays.includes(weekday))).length;
}

/**
 * The days that count towards a bet: something was owed and all of it was kept. A promise for some times a week is
 * owed on no day in particular, so it only counts when the experiment has nothing else, and no week counts for more
 * than was planned for it. Either way a bet cannot be beaten by more days than betScale offers.
 */
export function daysKept(record: Pick<ExperimentRecord, "promises">): number {
  const daily = record.promises.filter((p) => !p.weekly);
  const counted: ExperimentPromise[] = daily.length > 0 ? daily : record.promises;
  const length = counted[0]?.days.length ?? 0;
  const days = Array.from({ length }, (_, i) => counted.map((p) => p.days[i]));

  if (daily.length > 0) {
    return days.filter((day) => {
      const owed = day.filter((d) => d.owed);
      return owed.length > 0 && owed.every((d) => d.state === "kept");
    }).length;
  }

  const planned = Math.max(0, ...counted.map((p) => p.weeklyTarget));
  let kept = 0;
  for (let week = 0; week < length; week += 7) {
    kept += Math.min(planned, days.slice(week, week + 7).filter((day) => day.some((d) => d.state === "kept")).length);
  }
  return kept;
}

/** How far the bets were from the record, when there are enough to say. Above zero means too hopeful. */
export function calibration(bets: { bet: number; kept: number }[]): { off: number; lean: number } | null {
  if (bets.length < 2) return null;
  const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  return { off: Math.round(mean(bets.map((b) => Math.abs(b.bet - b.kept)))), lean: Math.round(mean(bets.map((b) => b.bet - b.kept))) };
}
