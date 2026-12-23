import { addDays, differenceInCalendarDays } from "date-fns";
import { dayKey } from "@/lib/date-utils";
import type { SprintWindow } from "./commitments";
import { isDayOff } from "./days-off";
import { localDay, localKey } from "./promise-days";

/** One empty day is a normal evening. From two on, it helps to be asked. */
const AWAY_AFTER = 2;
/** Further back, nobody remembers. */
export const LONGEST_CATCH_UP = 7;

/**
 * The empty days right before today, oldest first (YYYY-MM-DD), at most the latest seven. Empty when it is only one.
 * Only days on which an experiment ran and that were not off: on others, nobody was expected to write.
 */
export function daysAway(logs: { date: Date | string; createdAt?: Date | string }[], sprints: SprintWindow[], now: Date): string[] {
  const today = localKey(now);
  const past = logs.map((log) => ({ key: dayKey(log.date), createdAt: log.createdAt })).filter(({ key }) => key < today);
  const written = new Set(past.map(({ key }) => key));
  // A day that is filled in today does not end the gap, or the days before it would never be asked about again
  const toPersonDay = now.getTime() - Date.now();
  const logged = past
    .filter(({ createdAt }) => !createdAt || localKey(new Date(new Date(createdAt).getTime() + toPersonDay)) < today)
    .map(({ key }) => key).sort();

  const starts = sprints.map((s) => dayKey(s.startDate)).filter((key) => key < today).sort();
  const last = logged.at(-1);
  const from = last ? addDays(localDay(last), 1) : starts[0] ? localDay(starts[0]) : null;
  if (!from) return [];

  const end = localDay(today);
  // Seven days of the calendar, however long ago the last experiment ran
  const earliest = addDays(end, -LONGEST_CATCH_UP);
  const since = from < earliest ? earliest : from;
  const ran = (key: string) => sprints.some((s) => dayKey(s.startDate) <= key && key <= dayKey(s.endDate) && !isDayOff(s.daysOff, key));
  const gap = Array.from({ length: Math.max(0, differenceInCalendarDays(end, since)) }, (_, i) => localKey(addDays(since, i))).filter(ran);
  return gap.length < AWAY_AFTER ? [] : gap.filter((key) => !written.has(key));
}
