import { addDays, differenceInCalendarDays, endOfWeek, format, startOfDay, startOfWeek } from "date-fns";
import type { DayRange } from "@/lib/user-settings";
import { isDayOff } from "./days-off";

/**
 * How many promise "units" are expected inside a date window, counting only
 * the days the sprint is actually running and that are not off. Without this a sprint that started
 * on Sunday was judged against a full week, and a "3 times a week" promise was
 * counted as if it were daily.
 */
export interface CommitmentPromise {
  /** 'avoid' is something not to do. Anything else is something to do. */
  kind?: string | null;
  type: string;
  weeklyTarget?: number | null;
  scheduleDays?: number[] | null;
  /** Its first day, when it was added to an experiment that was already running, YYYY-MM-DD. */
  startsOn?: string | null;
  /** The first day on which it owes nothing any more. */
  archivedOn?: string | null;
}

/** Whether a promise was there from `first` to `last`, at least for a day. Every rule about owing asks this. */
export const isThere = ({ startsOn, archivedOn }: Pick<CommitmentPromise, "startsOn" | "archivedOn">, first: string, last = first) =>
  (!startsOn || startsOn <= last) && (!archivedOn || archivedOn > first);

export interface SprintWindow {
  startDate: Date | string;
  endDate: Date | string;
  /** The person's days off. Every rule about what is owed reads them from here. */
  daysOff?: DayRange[];
}

export function commitmentInWindow(
  promise: CommitmentPromise,
  windowStart: Date,
  windowEnd: Date,
  sprint: SprintWindow
): number {
  const start = new Date(Math.max(startOfDay(windowStart).getTime(), startOfDay(new Date(sprint.startDate)).getTime()));
  const end = new Date(Math.min(startOfDay(windowEnd).getTime(), startOfDay(new Date(sprint.endDate)).getTime()));
  if (start > end) return 0;

  const days = differenceInCalendarDays(end, start) + 1;

  const chosen = promise.type !== "weekly" && promise.scheduleDays?.length ? promise.scheduleDays : null;

  let count = 0;
  for (let i = 0; i < days; i++) {
    const day = addDays(start, i);
    if (chosen && !chosen.includes(day.getDay())) continue;
    const key = format(day, "yyyy-MM-dd");
    if (isThere(promise, key) && !isDayOff(sprint.daysOff, key)) count++;
  }
  return promise.type === "weekly" ? Math.min(promise.weeklyTarget || 3, count) : count;
}

/** Same, for any length of range: adds up each Monday-to-Sunday week inside it. */
export function commitmentOverRange(
  promise: CommitmentPromise,
  rangeStart: Date,
  rangeEnd: Date,
  sprint: SprintWindow
): number {
  let total = 0;
  let weekStart = startOfWeek(rangeStart, { weekStartsOn: 1 });
  while (weekStart <= rangeEnd) {
    const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
    const from = weekStart < rangeStart ? rangeStart : weekStart;
    const to = weekEnd > rangeEnd ? rangeEnd : weekEnd;
    total += commitmentInWindow(promise, from, to, sprint);
    weekStart = addDays(weekStart, 7);
  }
  return total;
}

export const isAvoid = (promise: { kind?: string | null }) => promise.kind === "avoid";

const WEEK = [1, 2, 3, 4, 5, 6, 0];
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function howOften({ type, scheduleDays, weeklyTarget }: CommitmentPromise) {
  if (type === "weekly") return weeklyTarget === 1 ? "Once a week" : `${weeklyTarget ?? 3} times a week`;
  const days = scheduleDays?.length || 7;
  if (days === 7) return "Every day";
  const chosen = WEEK.filter((day) => scheduleDays!.includes(day));
  if (chosen.join() === "1,2,3,4,5") return "Weekdays";
  if (chosen.join() === "6,0") return "Weekends";
  return chosen.map((day) => DAY_NAMES[day]).join(", ");
}
