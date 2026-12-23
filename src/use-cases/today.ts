import { addDays, differenceInCalendarDays, endOfWeek, format, startOfWeek, subDays } from "date-fns";
import { dayKey } from "@/lib/date-utils";
import { commitmentInWindow, isAvoid, isThere, type CommitmentPromise, type SprintWindow } from "./commitments";
import { isDayOff } from "./days-off";
import { brokenDays, isOwedOn, keptDays, localKey, localWindow, type PromiseMark } from "./promise-days";
import type { PromisePart } from "./streaks";

/** How often a promise was kept from Monday to Sunday, counted the same way as on the week page. */
export function weekProgress(
  promise: CommitmentPromise & { id: string },
  marks: PromiseMark[],
  sprint: SprintWindow,
  now: Date
) {
  const monday = startOfWeek(now, { weekStartsOn: 1 });
  const sunday = endOfWeek(now, { weekStartsOn: 1 });
  const [first, last] = [format(monday, "yyyy-MM-dd"), format(sunday, "yyyy-MM-dd")];
  const kept = marks.filter((m) =>
    m.promiseId === promise.id && m.completed && dayKey(m.date) >= first && dayKey(m.date) <= last
  ).length;
  const target = commitmentInWindow(promise, monday, sunday, sprint);

  return { kept, target, progress: target > 0 ? Math.min(100, (kept / target) * 100) : 0 };
}

export interface StripDay {
  /** YYYY-MM-DD */
  key: string;
  isToday: boolean;
  hasLog: boolean;
  /** Promises kept that day. */
  kept: number;
  /** Promises kept or owed that day. */
  due: number;
  /** The person has this day off. */
  off?: boolean;
}

/** The last days, oldest first, with what was kept on each. */
export function stripDays(count: number, logs: { date: Date | string }[], marks: PromiseMark[], now: Date, parts: PromisePart[] = []): StripDay[] {
  const logged = new Set(logs.map((l) => dayKey(l.date)));
  const keptOn = keptDays(marks);
  const brokenOn = brokenDays(marks);
  return Array.from({ length: count }, (_, i) => {
    const date = subDays(now, count - 1 - i);
    const key = format(date, "yyyy-MM-dd");
    const kept = [...keptOn.values()].filter((days) => days.has(key)).length;
    const missed = parts.filter(({ promise, sprint }) =>
      isOwedOn(promise, sprint, date) && !keptOn.get(promise.id)?.has(key)
      // Nothing to do about something to avoid, so it only counts once it happened
      && (!isAvoid(promise) || brokenOn.get(promise.id)?.has(key))
    ).length;
    return {
      key,
      isToday: i === count - 1,
      hasLog: logged.has(key),
      kept,
      due: kept + missed,
      ...(isDayOff(parts[0]?.sprint.daysOff, key) && { off: true }),
    };
  });
}

/** Whether today has to be one of the days: owed by the calendar, or needed to still make the week. */
export function isDueToday(promise: CommitmentPromise, sprint: SprintWindow, week: { kept: number; target: number }, now: Date): boolean {
  if (isAvoid(promise)) return false;
  if (promise.type !== "weekly") return isOwedOn(promise, sprint, now);
  const { startDate, endDate } = localWindow(sprint);
  if (now < startDate || now >= addDays(endDate, 1)) return false;
  const sunday = endOfWeek(now, { weekStartsOn: 1 });
  if (isDayOff(sprint.daysOff, localKey(now)) || !isThere(promise, localKey(now))) return false;
  const daysLeft = Array.from({ length: differenceInCalendarDays(sunday < endDate ? sunday : endDate, now) + 1 }, (_, i) => localKey(addDays(now, i)))
    .filter((key) => !isDayOff(sprint.daysOff, key)).length;
  return week.kept < week.target && week.target - week.kept >= daysLeft;
}
