import { addDays, addWeeks, differenceInCalendarDays, format, startOfWeek, startOfDay } from "date-fns";
import { dayKey } from "@/lib/date-utils";
import { isDayOff } from "./days-off";
import { commitmentInWindow, isAvoid, isThere, type CommitmentPromise, type SprintWindow } from "./commitments";

export type MarkedPromise = CommitmentPromise & { id: string };

export interface PromiseMark {
  promiseId: string;
  date: Date | string;
  completed: boolean;
}

/** "unknown" is a day nobody wrote anything about. That is not a miss.
 * "off" is a day on which nothing was owed: another weekday, a day off, a day outside the experiment, a day before it was added or after it was archived, or any day of a weekly promise.
 */
export type PromiseDayState = "kept" | "missed" | "unknown" | "today" | "off" | "future";

export interface PromiseDay {
  /** YYYY-MM-DD */
  key: string;
  state: PromiseDayState;
}

/** A stored day as a local date, so date-fns counts in the person's calendar. */
export const localDay = (value: Date | string) => new Date(`${dayKey(value)}T00:00:00`);
export const localKey = (date: Date) => format(date, "yyyy-MM-dd");

/** The sprint with its days in the person's calendar. */
export const localWindow = ({ startDate, endDate, daysOff }: SprintWindow) => ({
  startDate: localDay(startDate),
  endDate: localDay(endDate),
  daysOff,
});

function daysOf(marks: PromiseMark[], completed: boolean): Map<string, Set<string>> {
  const days = new Map<string, Set<string>>();
  for (const mark of marks) {
    if (mark.completed !== completed) continue;
    if (!days.has(mark.promiseId)) days.set(mark.promiseId, new Set());
    days.get(mark.promiseId)!.add(dayKey(mark.date));
  }
  return days;
}

/** The days on which each promise was kept. */
export const keptDays = (marks: PromiseMark[]) => daysOf(marks, true);
/** The days marked as not kept. For something to avoid: the days on which it happened. */
export const brokenDays = (marks: PromiseMark[]) => daysOf(marks, false);

/** What is known about the days that were not kept. Without it, each of them counts as missed. */
export interface Known {
  /** Days with a record, YYYY-MM-DD. */
  logged: Set<string>;
  broken?: Set<string>;
}

function notKept(promise: CommitmentPromise, key: string, known?: Known): PromiseDayState {
  if (!known || known.broken?.has(key)) return "missed";
  // Nobody said that it did not happen, so it is not known
  if (isAvoid(promise)) return "unknown";
  return known.logged.has(key) ? "missed" : "unknown";
}

export function isOwedOn(promise: CommitmentPromise, sprint: SprintWindow, date: Date): boolean {
  const { startDate, endDate } = localWindow(sprint);
  const day = startOfDay(date); // `date` can carry the time of day, and the window ends at the start of its last day
  return promise.type !== "weekly"
    && day >= startDate && day <= endDate
    && !isDayOff(sprint.daysOff, localKey(day))
    && isThere(promise, localKey(day))
    && (!promise.scheduleDays?.length || promise.scheduleDays.includes(date.getDay()));
}

/** What happened to one promise on each day from `from`, oldest first. */
export function promiseDays(
  promise: MarkedPromise, sprint: SprintWindow, kept: Set<string> | undefined, from: Date, count: number, today: Date, known?: Known
): PromiseDay[] {
  const todayKey = localKey(today);
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const { startDate, endDate } = localWindow(sprint);
  const running = (date: Date) => date >= startDate && date <= endDate;
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(start, i);
    const key = localKey(date);
    const state = kept?.has(key) ? "kept"
      : key === todayKey && running(date) && isThere(promise, key) ? (isAvoid(promise) && known?.broken?.has(key) ? "missed" : "today")
        : key > todayKey ? "future"
          : isOwedOn(promise, sprint, date) ? notKept(promise, key, known) : "off";
    return { key, state };
  });
}

const LONGEST_SHOWN = 56;
export const RECENT_DAYS = 28;

/** The whole experiment when it fits, otherwise its most recent days. */
export function shownWindow(sprint: SprintWindow, today: Date): { from: Date; count: number } {
  const { startDate, endDate } = localWindow(sprint);
  const length = differenceInCalendarDays(endDate, startDate) + 1;
  if (length <= LONGEST_SHOWN) return { from: startDate, count: Math.max(1, length) };
  const recent = addDays(new Date(today.getFullYear(), today.getMonth(), today.getDate()), 1 - RECENT_DAYS);
  return { from: recent < startDate ? startDate : recent, count: RECENT_DAYS };
}

/** Days since the promise was last kept, or since it began when it never was, and how many of them were off. */
export function daysSinceKept(sprint: SprintWindow, kept: Set<string> | undefined, today: Date, startsOn?: string | null) {
  const todayKey = localKey(today);
  const last = [...(kept ?? [])].filter((key) => key <= todayKey).sort().at(-1);
  const since = last ? new Date(`${last}T00:00:00`) : startsOn ? localDay(startsOn) : localWindow(sprint).startDate;
  const days = Math.max(0, differenceInCalendarDays(today, since));
  const off = Array.from({ length: days }, (_, i) => localKey(addDays(since, i + 1))).filter((key) => isDayOff(sprint.daysOff, key)).length;
  return { days, off, ever: Boolean(last) };
}

export interface PromiseWeekBar {
  /** The Monday, YYYY-MM-DD */
  key: string;
  kept: number;
  target: number;
  isCurrent: boolean;
}

const WEEKS_SHOWN = 8;

/** Kept against promised in each week of the experiment, the latest eight when it is longer. */
export function promiseWeeks(promise: MarkedPromise, sprint: SprintWindow, kept: Set<string> | undefined, today: Date): PromiseWeekBar[] {
  const { startDate, endDate } = localWindow(sprint);
  const thisMonday = startOfWeek(today, { weekStartsOn: 1 });
  const last = endDate < today ? startOfWeek(endDate, { weekStartsOn: 1 }) : thisMonday;
  const bars: PromiseWeekBar[] = [];
  for (let monday = startOfWeek(startDate, { weekStartsOn: 1 }); monday <= last; monday = addWeeks(monday, 1)) {
    const [first, end] = [localKey(monday), localKey(addDays(monday, 6))];
    bars.push({
      key: first,
      kept: [...(kept ?? [])].filter((key) => key >= first && key <= end).length,
      target: commitmentInWindow(promise, monday, addDays(monday, 6), localWindow(sprint)),
      isCurrent: localKey(thisMonday) === first,
    });
  }
  return bars.slice(-WEEKS_SHOWN);
}
