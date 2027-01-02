import { addDays, addWeeks, differenceInCalendarDays, startOfWeek } from "date-fns";
import { dayKey } from "@/lib/date-utils";
import { commitmentInWindow, isAvoid, type SprintWindow } from "./commitments";
import { isDayOff } from "./days-off";
import {
  brokenDays, isOwedOn, keptDays, localKey, localWindow, promiseDays, type Known, type MarkedPromise, type PromiseDay, type PromiseDayState, type PromiseMark,
} from "./promise-days";

/** This many days without a kept promise end a streak, even when none of them was owed. */
const QUIET_DAYS = 7;
const QUIET_WEEKS = 2;

export interface PromisePart {
  promise: MarkedPromise & { seriesId?: string | null };
  sprint: SprintWindow;
}

export type Kept = Map<string, Set<string>>;

export interface Streak {
  /** Without today (or this week), which is not over. */
  before: number;
  current: number;
  best: number;
}

const startOfParts = (parts: PromisePart[], today: Date) =>
  parts.length > 0 ? new Date(Math.min(...parts.map(({ sprint }) => localWindow(sprint).startDate.getTime()))) : today;

const dayOnly = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** Every experiment of a person carries the same days off. */
const daysOffOf = (parts: PromisePart[]) => parts[0]?.sprint.daysOff;

/** Days in a row with at least one of these promises kept. A day that owed nothing does not break it. */
export function dayStreak(parts: PromisePart[], kept: Kept, now: Date): Streak {
  const today = dayOnly(now);
  const keptOn = keptTogether(parts, kept);
  let run = 0;
  let best = 0;
  let quiet = 0;
  for (let date = startOfParts(parts, today); date < today; date = addDays(date, 1)) {
    if (keptOn.has(localKey(date))) {
      run += 1;
      quiet = 0;
      best = Math.max(best, run);
    } else if (!isDayOff(daysOffOf(parts), localKey(date))) {
      quiet += 1;
      if (quiet >= QUIET_DAYS || parts.some(({ promise, sprint }) => isOwedOn(promise, sprint, date))) run = 0;
    }
  }
  const current = run + (keptOn.has(localKey(today)) ? 1 : 0);
  return { before: run, current, best: Math.max(best, current) };
}

/**
 * Which promise it is, whatever experiment it stands in. The parts of one share a series: the person chose to continue
 * it in a new experiment, or to add it again. The same words alone link nothing. Changing what kind of promise it is
 * starts another one.
 */
export const sameKey = ({ id, seriesId, type, kind }: PromisePart["promise"]) =>
  `${type === "weekly" ? "weekly" : "daily"} ${isAvoid({ kind }) ? "avoid" : "do"} ${seriesId ?? id}`;

const firstDay = ({ promise, sprint }: PromisePart) => {
  const start = dayKey(sprint.startDate);
  return promise.startsOn && promise.startsOn > start ? promise.startsOn : start;
};

/** Two parts can begin on the same day. Then the one that is still there is the newer one, and after that the later experiment. */
const byAge = (a: PromisePart, b: PromisePart) =>
  firstDay(a).localeCompare(firstDay(b))
  || Number(!a.promise.archivedOn) - Number(!b.promise.archivedOn)
  || dayKey(a.sprint.startDate).localeCompare(dayKey(b.sprint.startDate))
  || dayKey(a.sprint.endDate).localeCompare(dayKey(b.sprint.endDate));

/** The parts of each promise together, the newest part last. */
export function samePromises<P extends PromisePart>(parts: P[]): P[][] {
  const groups = new Map<string, P[]>();
  for (const part of parts) {
    const key = sameKey(part.promise);
    groups.set(key, [...(groups.get(key) ?? []), part]);
  }
  return [...groups.values()].map((same) => same.sort(byAge));
}

/** The days on which each promise was kept. Something to avoid was not avoided on a day on which any of its parts says that it happened. */
export function keptOf(parts: PromisePart[], marks: PromiseMark[]): Kept {
  const kept = keptDays(marks);
  const broken = brokenDays(marks);
  for (const same of samePromises(parts.filter(({ promise }) => isAvoid(promise)))) {
    const slips = new Set(same.flatMap(({ promise }) => [...(broken.get(promise.id) ?? [])]));
    for (const { promise } of same) {
      const days = kept.get(promise.id);
      if (days) kept.set(promise.id, new Set([...days].filter((key) => !slips.has(key))));
    }
  }
  return kept;
}

/** How many promises were kept on a day. A mark without its promise counts for itself. */
export function keptOnDay(parts: PromisePart[], marks: PromiseMark[]): (key: string) => number {
  const kept = keptOf(parts, marks);
  const groups = samePromises(parts).map((same) => same.map(({ promise }) => promise.id));
  const known = new Set(groups.flat());
  const all = [...groups, ...[...kept.keys()].filter((id) => !known.has(id)).map((id) => [id])];
  return (key) => all.filter((ids) => ids.some((id) => kept.get(id)?.has(key))).length;
}

/**
 * The marks that count for one experiment: its own, and those that the same promise got on one of its days in the
 * experiment before or after it. These are returned as marks of its own promise.
 */
export function marksWithin<M extends PromiseMark>(own: PromisePart[], all: PromisePart[], marks: M[]): M[] {
  const ownIds = new Set(own.map(({ promise }) => promise.id));
  const newest = new Map(samePromises(own).map((same) => [sameKey(same[0].promise), same[same.length - 1]]));
  const partOf = new Map(all.map(({ promise }) => [promise.id, newest.get(sameKey(promise))]));
  return marks.flatMap((mark) => {
    if (ownIds.has(mark.promiseId)) return [mark];
    const part = partOf.get(mark.promiseId);
    const key = dayKey(mark.date);
    return part && dayKey(part.sprint.startDate) <= key && key <= dayKey(part.sprint.endDate) ? [{ ...mark, promiseId: part.promise.id }] : [];
  });
}

/** The days on which one promise was kept, in any of its parts. */
export const keptTogether = (parts: PromisePart[], kept: Kept) => new Set(parts.flatMap(({ promise }) => [...(kept.get(promise.id) ?? [])]));

/**
 * What the parts of one promise owe in a week. A day that two of them share is owed once. A "3 times a week" still asks
 * for three in the week in which it goes on, and for four when that is what the newest part asks for. It never asks for
 * more than its parts did: five times a week that begins on a Saturday, after once a week, is three in that week.
 */
export function owedTogether(parts: PromisePart[], start: Date, end: Date): number {
  const owed = parts.map(({ promise, sprint }) => commitmentInWindow(promise, start, end, localWindow(sprint)));
  if (parts.length === 1) return owed[0];
  const weekly = parts[0]?.promise.type === "weekly";
  let days = 0;
  for (let date = dayOnly(start); date <= end; date = addDays(date, 1)) {
    if (parts.some(({ promise, sprint }) => isOwedOn(weekly ? { ...promise, type: "daily", scheduleDays: null } : promise, sprint, date))) days += 1;
  }
  if (!weekly) return days;
  const newest = parts.filter((_, i) => owed[i] > 0).at(-1);
  return newest ? Math.min(days, owed.reduce((a, b) => a + b, 0), newest.promise.weeklyTarget || 3) : 0;
}

/** How far one promise is in its experiment: how often it was kept, of all the times it is promised from start to end. */
export function questPlan(parts: PromisePart[], sprint: SprintWindow, kept: Kept) {
  const { startDate, endDate } = localWindow(sprint);
  const [from, to] = [localKey(startDate), localKey(endDate)];
  const done = [...keptTogether(parts, kept)].filter((key) => key >= from && key <= to).length;
  if (parts.at(-1)?.promise.type !== "weekly") return { kept: done, planned: owedTogether(parts, startDate, endDate), from, to };
  // A "3 times a week" is counted week by week: owed over a longer time, it would still say three
  let planned = 0;
  for (let monday = startOfWeek(startDate, { weekStartsOn: 1 }); monday <= endDate; monday = addWeeks(monday, 1)) {
    const sunday = addDays(monday, 6);
    planned += owedTogether(parts, monday, sunday);
  }
  return { kept: done, planned, from, to };
}

/** What says most about a day comes first. */
const STATES: PromiseDayState[] = ["kept", "missed", "today", "unknown", "future", "off"];

/** What happened to one promise on each day from `from`, whichever of its parts it was. */
export function daysTogether(
  parts: PromisePart[], kept: Kept, from: Date, count: number, today: Date, known: { logged: Known["logged"]; broken: Kept }
): PromiseDay[] {
  const all = parts.map(({ promise, sprint }) =>
    promiseDays(promise, sprint, kept.get(promise.id), from, count, today, { logged: known.logged, broken: known.broken.get(promise.id) }));
  return all[0].map(({ key }, i) => ({ key, state: STATES.find((state) => all.some((days) => days[i].state === state))! }));
}

/** Marks are read this far back. */
const HISTORY_DAYS = 365;

/** Every day of one promise, back through the experiments it went on in, to the last day its experiment plans. */
export function promiseHistory(
  parts: PromisePart[], sprint: SprintWindow, kept: Kept, today: Date, known: { logged: Known["logged"]; broken: Kept }
): PromiseDay[] {
  const oldest = addDays(dayOnly(today), 1 - HISTORY_DAYS);
  const first = startOfParts(parts, today);
  const from = first > oldest ? first : oldest;
  const count = differenceInCalendarDays(localWindow(sprint).endDate, from) + 1;
  return daysTogether(parts, kept, from, Math.max(1, count), today, known);
}

/** Weeks in a row in which a "3 times a week" promise was kept that often. */
export function weekStreak(parts: PromisePart[], kept: Kept, now: Date): Streak {
  const thisMonday = startOfWeek(now, { weekStartsOn: 1 });
  const keptOn = keptTogether(parts, kept);
  const met = (monday: Date) => {
    const sunday = addDays(monday, 6);
    const [first, last] = [localKey(monday), localKey(sunday)];
    const owed = owedTogether(parts, monday, sunday);
    const done = [...keptOn].filter((key) => key >= first && key <= last).length;
    return owed === 0 ? null : done >= owed;
  };

  let run = 0;
  let best = 0;
  let quiet = 0;
  const first = startOfWeek(startOfParts(parts, now), { weekStartsOn: 1 });
  for (let monday = first; monday < thisMonday; monday = addWeeks(monday, 1)) {
    const result = met(monday);
    // A whole week off neither goes on nor ends it
    if (result === null && Array.from({ length: 7 }, (_, i) => localKey(addDays(monday, i))).every((key) => isDayOff(daysOffOf(parts), key))) continue;
    quiet = result === null ? quiet + 1 : 0;
    if (result) run += 1;
    else if (result === false || quiet >= QUIET_WEEKS) run = 0;
    best = Math.max(best, run);
  }
  const current = run + (met(thisMonday) ? 1 : 0);
  return { before: run, current, best: Math.max(best, current) };
}

/** The streak of one promise. It goes on when the same promise continues in a new experiment. */
export function promiseStreak<P extends { promise: MarkedPromise & { seriesId?: string | null }; sprint: SprintWindow }>(
  promise: MarkedPromise & { seriesId?: string | null }, all: P[], kept: Kept, now: Date
): Streak & { unit: "day" | "week" } {
  const [parts = []] = samePromises(all.filter((part) => sameKey(part.promise) === sameKey(promise)));
  return promise.type === "weekly"
    ? { ...weekStreak(parts, kept, now), unit: "week" }
    : { ...dayStreak(parts, kept, now), unit: "day" };
}
