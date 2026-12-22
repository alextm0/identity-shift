import { addDays, differenceInCalendarDays, format } from "date-fns";
import { dayKey } from "@/lib/date-utils";
import type { CommitmentPromise, SprintWindow } from "./commitments";

export type MarkedPromise = CommitmentPromise & { id: string };

export interface PromiseMark {
  promiseId: string;
  date: Date | string;
  completed: boolean;
}

/** "off" is a day on which nothing was owed: another weekday, a day outside the experiment, or any day of a weekly promise. */
export type PromiseDayState = "kept" | "missed" | "today" | "off" | "future";

export interface PromiseDay {
  /** YYYY-MM-DD */
  key: string;
  state: PromiseDayState;
}

/** A stored day as a local date, so date-fns counts in the person's calendar. */
export const localDay = (value: Date | string) => new Date(`${dayKey(value)}T00:00:00`);
export const localKey = (date: Date) => format(date, "yyyy-MM-dd");

/** The sprint with its days in the person's calendar. */
export const localWindow = ({ startDate, endDate }: SprintWindow) => ({
  startDate: localDay(startDate),
  endDate: localDay(endDate),
});

/** The days on which each promise was kept. */
export function keptDays(marks: PromiseMark[]): Map<string, Set<string>> {
  const kept = new Map<string, Set<string>>();
  for (const mark of marks) {
    if (!mark.completed) continue;
    if (!kept.has(mark.promiseId)) kept.set(mark.promiseId, new Set());
    kept.get(mark.promiseId)!.add(dayKey(mark.date));
  }
  return kept;
}

export function isOwedOn(promise: CommitmentPromise, sprint: SprintWindow, date: Date): boolean {
  const { startDate, endDate } = localWindow(sprint);
  return promise.type !== "weekly"
    && date >= startDate && date <= endDate
    && (!promise.scheduleDays?.length || promise.scheduleDays.includes(date.getDay()));
}

/** What happened to one promise on each day from `from`, oldest first. */
export function promiseDays(
  promise: MarkedPromise, sprint: SprintWindow, kept: Set<string> | undefined, from: Date, count: number, today: Date
): PromiseDay[] {
  const todayKey = localKey(today);
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const { startDate, endDate } = localWindow(sprint);
  const running = (date: Date) => date >= startDate && date <= endDate;
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(start, i);
    const key = localKey(date);
    const state = kept?.has(key) ? "kept"
      : key === todayKey && running(date) ? "today"
        : key > todayKey ? "future"
          : isOwedOn(promise, sprint, date) ? "missed" : "off";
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

/** Days since the promise was last kept, or since the experiment began when it never was. */
export function daysSinceKept(sprint: SprintWindow, kept: Set<string> | undefined, today: Date) {
  const todayKey = localKey(today);
  const last = [...(kept ?? [])].filter((key) => key <= todayKey).sort().at(-1);
  const since = last ? new Date(`${last}T00:00:00`) : localWindow(sprint).startDate;
  return { days: Math.max(0, differenceInCalendarDays(today, since)), ever: Boolean(last) };
}
