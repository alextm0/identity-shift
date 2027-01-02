import { addDays, addWeeks, differenceInCalendarDays, endOfWeek, format, startOfWeek, subDays } from "date-fns";
import { dayKey } from "@/lib/date-utils";
import { isAvoid, isThere, type CommitmentPromise, type SprintWindow } from "./commitments";
import { isDayOff } from "./days-off";
import { brokenDays, daysSinceKept, isOwedOn, localDay, localKey, localWindow, type PromiseMark } from "./promise-days";
import { keptOf, keptOnDay, keptTogether, owedTogether, samePromises, type Kept, type PromisePart } from "./streaks";

/**
 * The last day of this week that a count on Today may ask for. Days still to come are not owed yet, as on the week page.
 * A promise of some times a week is owed on no day in particular, so its whole number stands from Monday.
 */
const countedUpTo = (parts: PromisePart[], sunday: Date, now: Date) =>
  parts.at(-1)?.promise.type === "weekly" || now > sunday ? sunday : now;

/** How often one promise, with all its parts, was kept from Monday to Sunday, counted the same way as on the week page. */
export function weekProgress(parts: PromisePart[], keptOn: Kept, now: Date) {
  const monday = startOfWeek(now, { weekStartsOn: 1 });
  const sunday = endOfWeek(now, { weekStartsOn: 1 });
  const [first, last] = [localKey(monday), localKey(sunday)];
  const kept = [...keptTogether(parts, keptOn)].filter((key) => key >= first && key <= last).length;
  const target = owedTogether(parts, monday, sunday);

  const soFar = owedTogether(parts, monday, countedUpTo(parts, sunday, now));

  return { kept, target, soFar, progress: target > 0 ? Math.min(100, (kept / target) * 100) : 0 };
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
export function promiseWeeks(parts: PromisePart[], sprint: SprintWindow, keptOn: Kept, today: Date): PromiseWeekBar[] {
  const { startDate, endDate } = localWindow(sprint);
  const thisMonday = startOfWeek(today, { weekStartsOn: 1 });
  const last = endDate < today ? startOfWeek(endDate, { weekStartsOn: 1 }) : thisMonday;
  const kept = [...keptTogether(parts, keptOn)];
  const bars: PromiseWeekBar[] = [];
  for (let monday = startOfWeek(startDate, { weekStartsOn: 1 }); monday <= last; monday = addWeeks(monday, 1)) {
    const [first, end] = [localKey(monday), localKey(addDays(monday, 6))];
    bars.push({
      key: first,
      kept: kept.filter((key) => key >= first && key <= end).length,
      target: owedTogether(parts, monday, countedUpTo(parts, addDays(monday, 6), today)),
      isCurrent: localKey(thisMonday) === first,
    });
  }
  return bars.slice(-WEEKS_SHOWN);
}

/**
 * Where one running promise stands today, with what was said of it before: it may have gone on from an earlier
 * experiment, or have been archived and added again. `shown` are the promises that have a card of their own.
 */
export function standsToday(part: PromisePart, all: PromisePart[], marks: PromiseMark[], shown: Set<string>, now: Date) {
  const { promise, sprint } = part;
  const parts = samePromises([...all.filter((one) => one.promise.id !== promise.id), part]).find((same) => same.includes(part))!;
  const kept = keptOf(parts, marks);
  const today = localKey(now);
  const week = weekProgress(parts, kept, now);

  // What was answered today before it went on is not asked again
  const before = marks.filter((mark) => dayKey(mark.date) === today && !shown.has(mark.promiseId) && parts.some((one) => one.promise.id === mark.promiseId));
  const earlier = isAvoid(promise) && before.some((mark) => !mark.completed) ? "broken" as const
    : before.some((mark) => mark.completed) ? "kept" as const : undefined;

  // The last answer from before it went on counts as far back as the week in which it did
  const began = localKey(startOfWeek(localDay(promise.startsOn ?? sprint.startDate), { weekStartsOn: 1 }));
  const lately = new Set([...keptTogether(parts, kept)].filter((key) => key >= began));

  return {
    parts, week, earlier,
    owedToday: !earlier && isOwedOn(promise, sprint, now),
    dueToday: !earlier && isDueToday(promise, sprint, week, now),
    lastKept: daysSinceKept(sprint, lately, now, promise.startsOn),
  };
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
  /** Before anything of theirs began, so there is nothing to show. */
  before?: boolean;
}

/** The last days, oldest first, with what was kept on each. */
export function stripDays(count: number, logs: { date: Date | string }[], marks: PromiseMark[], now: Date, parts: PromisePart[] = []): StripDay[] {
  const logged = new Set(logs.map((l) => dayKey(l.date)));
  const keptOn = keptOf(parts, marks);
  const brokenOn = brokenDays(marks);
  const keptCount = keptOnDay(parts, marks);
  // The first day with anything in it: an experiment, or something logged or imported from before one
  const began = [...logged, ...marks.map((m) => dayKey(m.date)), ...parts.map(({ sprint }) => localKey(localWindow(sprint).startDate))].sort()[0];
  const promises = samePromises(parts).map((same) => ({ same, ids: same.map(({ promise }) => promise.id) }));
  return Array.from({ length: count }, (_, i) => {
    const date = subDays(now, count - 1 - i);
    const key = format(date, "yyyy-MM-dd");
    const isKept = (id: string) => Boolean(keptOn.get(id)?.has(key));
    const kept = keptCount(key);
    const missed = promises.filter(({ same, ids }) =>
      !ids.some(isKept) && same.some(({ promise, sprint }) => isOwedOn(promise, sprint, date))
      // Nothing to do about something to avoid, so it only counts once it happened
      && (!isAvoid(same[0].promise) || ids.some((id) => brokenOn.get(id)?.has(key)))
    ).length;
    return {
      key,
      isToday: i === count - 1,
      hasLog: logged.has(key),
      kept,
      due: kept + missed,
      ...(isDayOff(parts[0]?.sprint.daysOff, key) && { off: true }),
      ...(began && key < began && i < count - 1 && { before: true }),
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
