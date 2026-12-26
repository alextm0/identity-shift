import type { DayRange } from "@/lib/user-settings";

/** Long enough for a summer away. Longer than that, an experiment is better paused. */
export const LONGEST_DAYS_OFF = 60;
export const MOST_DAYS_OFF = 100;

/** Another day of the calendar, YYYY-MM-DD in and out. */
export const shiftDay = (key: string, days: number) =>
  new Date(Date.parse(`${key}T10:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Whether the person chose to have this day off. Nothing is owed then, and nothing can be missed. */
export const isDayOff = (daysOff: DayRange[] | undefined, key: string) =>
  daysOff?.some(({ from, to }) => from <= key && key <= to) ?? false;

/** The days on which something could have been written: all but the days off, unless one was written anyway. */
export const daysToWrite = (keys: string[], daysOff: DayRange[] | undefined, written: Set<string>) =>
  keys.filter((key) => written.has(key) || !isDayOff(daysOff, key)).length;

/** The first day from `today` on that is not off. */
export function firstDayBack(daysOff: DayRange[], today: string): string {
  let day = today;
  while (isDayOff(daysOff, day)) day = shiftDay(day, 1);
  return day;
}

/** The running range and those to come, the next one first. */
export const openRanges = (daysOff: DayRange[], today: string) =>
  daysOff.filter(({ to }) => to >= today).sort((a, b) => a.from.localeCompare(b.from));

export type DaysOffChange = { daysOff: DayRange[] } | { problem: string };

/** Only from today on: a day that was missed stays missed. */
export function addRange(daysOff: DayRange[], { from, to, name }: DayRange, today: string): DaysOffChange {
  if (from < today) return { problem: "Days off can only start today or later." };
  if (to < from) return { problem: "The last day has to come after the first." };
  if (to > shiftDay(from, LONGEST_DAYS_OFF - 1)) return { problem: `You can take ${LONGEST_DAYS_OFF} days off at a time at most.` };
  if (daysOff.some((other) => from <= other.to && other.from <= to)) return { problem: "Some of these days are already off." };
  if (daysOff.length >= MOST_DAYS_OFF) return { problem: "There is no room for more days off." };
  return { daysOff: [...daysOff, { from, to, ...(name ? { name } : {}) }].sort((a, b) => a.from.localeCompare(b.from)) };
}

/** Takes back days off that are still to come. One that is running ends with yesterday. */
export function endRange(daysOff: DayRange[], from: string, today: string): DaysOffChange {
  const range = daysOff.find((other) => other.from === from);
  if (!range) return { problem: "These days off are not there any more." };
  if (range.to < today) return { problem: "These days are over, so they stay in your record." };
  const others = daysOff.filter((other) => other !== range);
  return { daysOff: from < today ? [...others, { ...range, to: shiftDay(today, -1) }].sort((a, b) => a.from.localeCompare(b.from)) : others };
}
