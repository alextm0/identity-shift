import { addDays, addWeeks, startOfWeek } from "date-fns";
import { commitmentInWindow, type SprintWindow } from "./commitments";
import { isDayOff } from "./days-off";
import { isOwedOn, localKey, localWindow, type MarkedPromise } from "./promise-days";

/** This many days without a kept promise end a streak, even when none of them was owed. */
const QUIET_DAYS = 7;
const QUIET_WEEKS = 2;

export interface PromisePart {
  promise: MarkedPromise;
  sprint: SprintWindow;
}

type Kept = Map<string, Set<string>>;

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
  const keptOn = new Set(parts.flatMap(({ promise }) => [...(kept.get(promise.id) ?? [])]));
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

/** Weeks in a row in which a "3 times a week" promise was kept that often. */
export function weekStreak(parts: PromisePart[], kept: Kept, now: Date): Streak {
  const thisMonday = startOfWeek(now, { weekStartsOn: 1 });
  const met = (monday: Date) => {
    const sunday = addDays(monday, 6);
    const [first, last] = [localKey(monday), localKey(sunday)];
    let owed = 0;
    let done = 0;
    for (const { promise, sprint } of parts) {
      owed += commitmentInWindow(promise, monday, sunday, localWindow(sprint));
      done += [...(kept.get(promise.id) ?? [])].filter((key) => key >= first && key <= last).length;
    }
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

const sameWords = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The streak of one promise. It goes on when the same promise continues in a new experiment. */
export function promiseStreak<P extends { promise: MarkedPromise & { text: string }; sprint: SprintWindow }>(
  promise: MarkedPromise & { text: string }, all: P[], kept: Kept, now: Date
): Streak & { unit: "day" | "week" } {
  const parts = all.filter((part) => part.promise.type === promise.type && sameWords(part.promise.text, promise.text));
  return promise.type === "weekly"
    ? { ...weekStreak(parts, kept, now), unit: "week" }
    : { ...dayStreak(parts, kept, now), unit: "day" };
}
