import { addDays, addWeeks, differenceInCalendarDays, startOfWeek } from "date-fns";
import { dayKey } from "@/lib/date-utils";
import { promiseLook, type PromiseColor } from "@/lib/promise-look";
import type { DailyLog, SprintWithDetails } from "@/lib/types";
import { commitmentInWindow, isThere } from "./commitments";
import { isDayOff } from "./days-off";
import {
  brokenDays, isOwedOn, keptDays, localKey, localWindow, promiseDays, RECENT_DAYS, type MarkedPromise, type PromiseDay, type PromiseMark,
} from "./promise-days";
import { dayStreak } from "./streaks";

const NOTES_SHOWN = 5;

type StatSprint = Pick<SprintWithDetails, "id" | "name" | "startDate" | "endDate" | "goals" | "daysOff">;
type StatLog = Pick<DailyLog, "date" | "proof" | "noticed">;

interface StatisticsInput {
  /** The person's own day, from appNow(). */
  today: Date;
  sprints: StatSprint[];
  logs: StatLog[];
  marks: PromiseMark[];
}

export interface KeptTotal {
  kept: number;
  target: number;
  /** Null when nothing was promised. */
  percent: number | null;
}

export interface PromiseStatistics extends KeptTotal {
  id: string;
  text: string;
  color: PromiseColor;
  experiment: string;
  days: PromiseDay[];
  /** Days owed on which nothing was written. They are not misses, and not kept either. */
  notRecorded: number;
  /** YYYY-MM-DD, when it was put away. */
  archivedOn: string | null;
}

export interface Gap {
  from: string;
  to: string;
  days: number;
}

export interface DayNote {
  date: string;
  proof: string | null;
  noticed: string | null;
}

/** Kept against promised in a range, week by week, so extra in one week never hides a miss in another. */
function keptTotal(parts: { promise: MarkedPromise; sprint: StatSprint }[], kept: Map<string, Set<string>>, from: Date, to: Date): KeptTotal {
  let done = 0;
  let target = 0;
  for (let monday = startOfWeek(from, { weekStartsOn: 1 }); monday <= to; monday = addWeeks(monday, 1)) {
    const start = monday < from ? from : monday;
    const sunday = addDays(monday, 6);
    const end = sunday > to ? to : sunday;
    for (const { promise, sprint } of parts) {
      const owed = commitmentInWindow(promise, start, end, localWindow(sprint));
      const count = [...(kept.get(promise.id) ?? [])].filter((key) => key >= localKey(start) && key <= localKey(end)).length;
      target += owed;
      done += Math.min(count, owed);
    }
  }
  return { kept: done, target, percent: target > 0 ? Math.round((done / target) * 100) : null };
}

/** The last 28 days against the 28 before them, streaks, gaps, each promise and the latest notes. */
export function buildStatistics({ today: now, sprints, logs, marks }: StatisticsInput) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const from = addDays(today, 1 - RECENT_DAYS);
  const previousTo = addDays(from, -1);
  const kept = keptDays(marks);
  const broken = brokenDays(marks);
  const logged = new Set(logs.map((log) => dayKey(log.date)));
  const parts = sprints.flatMap((sprint) => sprint.goals.flatMap((goal) => goal.promises)
    .map((promise, index) => ({ promise, sprint, color: promiseLook(promise, index).color })));

  const keptOnAny = new Set([...kept.values()].flatMap((days) => [...days]));
  const firstDay = parts.length > 0
    ? new Date(Math.min(...parts.map(({ sprint }) => localWindow(sprint).startDate.getTime())))
    : today;

  let gap: Gap | null = null;
  const gaps: Gap[] = [];
  for (let date = firstDay; date <= today; date = addDays(date, 1)) {
    const key = localKey(date);
    if (keptOnAny.has(key) || isDayOff(sprints[0]?.daysOff, key)) {
      gap = null;
    } else if (key !== localKey(today)) { // today is not over
      const missed = parts.some(({ promise, sprint }) => isOwedOn(promise, sprint, date));
      if (missed && date >= from) {
        if (!gap) gaps.push((gap = { from: key, to: key, days: 0 }));
        gap.to = key;
        gap.days = differenceInCalendarDays(date, new Date(`${gap.from}T00:00:00`)) + 1;
      }
    }
  }

  const streak = dayStreak(parts, kept, today);

  const promises: PromiseStatistics[] = parts
    .filter(({ promise, sprint }) => {
      const { startDate, endDate } = localWindow(sprint);
      return startDate <= today && endDate >= from && isThere(promise, localKey(from), localKey(today));
    })
    .map((part) => {
      const known = { logged, broken: broken.get(part.promise.id) };
      const days = promiseDays(part.promise, part.sprint, kept.get(part.promise.id), from, RECENT_DAYS, today, known);
      return {
        id: part.promise.id,
        text: part.promise.text,
        color: part.color,
        experiment: part.sprint.name,
        ...keptTotal([part], kept, from, today),
        days,
        notRecorded: days.filter((day) => day.state === "unknown").length,
        archivedOn: part.promise.archivedOn ?? null,
      };
    });

  const notes: DayNote[] = logs
    .filter((log) => log.proof?.trim() || log.noticed?.trim())
    .map((log) => ({ date: dayKey(log.date), proof: log.proof?.trim() || null, noticed: log.noticed?.trim() || null }))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, NOTES_SHOWN);

  return {
    from: localKey(from),
    to: localKey(today),
    current: keptTotal(parts, kept, from, today),
    previous: keptTotal(parts, kept, addDays(previousTo, 1 - RECENT_DAYS), previousTo),
    streak: { current: streak.current, best: streak.best },
    gaps: gaps.reverse(),
    promises,
    notes,
  };
}

export type Statistics = ReturnType<typeof buildStatistics>;
