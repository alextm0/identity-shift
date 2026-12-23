import { dayKey } from "@/lib/date-utils";
import type { DailyLog, SprintWithDetails, PromiseLog } from "@/lib/types";
import type { DayRange } from "@/lib/user-settings";
import { addDays, addWeeks, differenceInCalendarDays, min, startOfWeek } from "date-fns";
import { daysToWrite, isDayOff, shiftDay } from "./days-off";
import { averageEnergy } from "./energy";
import { keptTotal } from "./kept-total";
import { localKey } from "./promise-days";
import { keptOf, keptTogether, owedTogether, samePromises } from "./streaks";

export interface WeeklySummaryForMonth {
  weekNumber: number;
  /** Its first day in the month. */
  weekStart: Date;
  kept: number;
  committed: number;
  ratio: number;
}

export interface CalendarDayData {
  date: Date;
  hasLog: boolean;
  /** An experiment was running. */
  running: boolean;
  /** A day off, on which nothing was owed. */
  off: boolean;
  kept: number;
  committed: number;
  ratio: number;
}

/** Days logged in a row. Days off in between do not end it. */
function calculateLongestStreak(logs: DailyLog[], daysOff: DayRange[] | undefined): number {
  if (logs.length === 0) return 0;

  const sortedDates = logs.map(log => new Date(log.date)).sort((a, b) => a.getTime() - b.getTime());
  let longestStreak = 1;
  let currentStreak = 1;

  for (let i = 1; i < sortedDates.length; i++) {
    const before = sortedDates[i - 1].toISOString().slice(0, 10);
    const between = Array.from({ length: Math.max(0, differenceInCalendarDays(sortedDates[i], sortedDates[i - 1]) - 1) }, (_, k) => shiftDay(before, k + 1));
    const daysDiff = differenceInCalendarDays(sortedDates[i], sortedDates[i - 1]) - between.filter((key) => isDayOff(daysOff, key)).length;
    if (daysDiff === 1) {
      currentStreak++;
      longestStreak = Math.max(longestStreak, currentStreak);
    } else {
      currentStreak = 1;
    }
  }

  return longestStreak;
}

/** The experiments that ran on at least one of these days, the earliest first. */
export const sprintsInMonth = <S extends Pick<SprintWithDetails, "startDate" | "endDate">>(sprints: S[], first: string, last: string): S[] =>
  sprints.filter((s) => dayKey(s.startDate) <= last && dayKey(s.endDate) >= first)
    .sort((a, b) => dayKey(a.startDate).localeCompare(dayKey(b.startDate)));

/**
 * One month over every experiment that ran in it. Only its days inside an experiment count, up to today. What was kept
 * is counted against what was owed week by week, as in Statistics, so extra never hides a miss.
 */
export function calculateMonthlySummary(
  allLogs: DailyLog[],
  allSprints: SprintWithDetails[],
  promiseLogs: PromiseLog[],
  monthStart: Date,
  monthEnd: Date,
  today: Date = monthEnd
) {
  const through = min([monthEnd, today]);
  const sprints = sprintsInMonth(allSprints, localKey(monthStart), localKey(monthEnd));
  const isRunning = (key: string) => sprints.some((s) => dayKey(s.startDate) <= key && key <= dayKey(s.endDate));
  const daysOff = sprints[0]?.daysOff; // every experiment of a person carries the same ones

  const dates = Array.from({ length: differenceInCalendarDays(monthEnd, monthStart) + 1 }, (_, i) => addDays(monthStart, i));
  const past = dates.map(localKey).filter((key) => key <= localKey(through) && isRunning(key));
  const logs = allLogs.filter((log) => past.includes(dayKey(log.date)));
  const written = new Set(logs.map((log) => dayKey(log.date)));

  const parts = sprints.flatMap((sprint) => sprint.goals.flatMap((goal) => goal.promises.map((promise) => ({ promise, sprint, goalId: goal.id }))));
  const kept = keptOf(parts, promiseLogs);
  const total = keptTotal(parts, kept, monthStart, through);

  const weeklySummaries: WeeklySummaryForMonth[] = [];
  for (let monday = startOfWeek(monthStart, { weekStartsOn: 1 }); monday <= monthEnd; monday = addWeeks(monday, 1)) {
    const weekStart = monday < monthStart ? monthStart : monday;
    const week = keptTotal(parts, kept, weekStart, min([addDays(monday, 6), through]));
    weeklySummaries.push({
      weekNumber: weeklySummaries.length + 1, weekStart, kept: week.kept, committed: week.target, ratio: week.target > 0 ? week.kept / week.target : 0,
    });
  }

  // A weekly promise is judged by its week, so ticking it does not count for the day
  const daily = samePromises(parts.filter(({ promise }) => promise.type !== "weekly")).map((same) => ({ same, days: keptTogether(same, kept) }));
  const calendarData = dates.map((date): CalendarDayData => {
    const key = localKey(date);
    const keptThen = daily.filter(({ days }) => days.has(key)).length;
    const committed = daily.reduce((sum, { same }) => sum + owedTogether(same, date, date), 0);
    return {
      date, hasLog: written.has(key), running: isRunning(key), off: isDayOff(daysOff, key), kept: keptThen, committed,
      ratio: committed > 0 ? Math.min(1, keptThen / committed) : (keptThen > 0 ? 1 : 0),
    };
  });

  // A promise that went on in a new experiment counts for the goal it has now
  const byGoal = new Map<string, typeof parts>();
  for (const same of samePromises(parts)) {
    const { goalId } = same[same.length - 1];
    byGoal.set(goalId, [...(byGoal.get(goalId) ?? []), ...same]);
  }
  // A goal that owed nothing in this month says nothing about it
  const goalRatios = [...byGoal.values()].flatMap((its) => {
    const { kept: done, target } = keptTotal(its, kept, monthStart, through);
    return target > 0 ? [done / target] : [];
  });

  return {
    totalPromisesKept: total.kept,
    totalPromisesTarget: total.target,
    promisesKeptRatio: total.target > 0 ? total.kept / total.target : 0,
    daysLogged: written.size,
    daysToLog: daysToWrite(past, daysOff, written),
    longestStreak: calculateLongestStreak(logs, daysOff),
    avgEnergy: averageEnergy(logs),
    weeklySummaries,
    calendarData,
    /** The average over the goals, 0 to 1. */
    goalsRatio: goalRatios.length > 0 ? goalRatios.reduce((sum, ratio) => sum + ratio, 0) / goalRatios.length : 0,
  };
}
