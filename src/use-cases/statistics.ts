import { addDays, differenceInCalendarDays } from "date-fns";
import { dayKey } from "@/lib/date-utils";
import { promiseLook, type PromiseLook } from "@/lib/promise-look";
import type { DailyLog, SprintWithDetails } from "@/lib/types";
import { isThere } from "./commitments";
import { isDayOff } from "./days-off";
import { keptTotal, type KeptTotal } from "./kept-total";
import { brokenDays, isOwedOn, localKey, localWindow, RECENT_DAYS, type PromiseDay, type PromiseMark } from "./promise-days";
import { daysTogether, dayStreak, keptOf, samePromises } from "./streaks";

type StatSprint = Pick<SprintWithDetails, "id" | "name" | "startDate" | "endDate" | "goals" | "daysOff">;
type StatLog = Pick<DailyLog, "date">;

interface StatisticsInput {
  /** The person's own day, from appNow(). */
  today: Date;
  sprints: StatSprint[];
  logs: StatLog[];
  marks: PromiseMark[];
}

export interface PromiseStatistics extends KeptTotal, Pick<PromiseLook, "color" | "icon"> {
  id: string;
  text: string;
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

/** The last 28 days against the 28 before them, streaks, gaps and each promise. */
export function buildStatistics({ today: now, sprints, logs, marks }: StatisticsInput) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const from = addDays(today, 1 - RECENT_DAYS);
  const previousTo = addDays(from, -1);
  const broken = brokenDays(marks);
  const logged = new Set(logs.map((log) => dayKey(log.date)));
  const parts = sprints.flatMap((sprint) => sprint.goals.flatMap((goal) => goal.promises)
    .map((promise, index) => ({ promise, sprint, look: promiseLook(promise, index) })));
  const kept = keptOf(parts, marks);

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

  const promises: PromiseStatistics[] = samePromises(parts
    .filter(({ promise, sprint }) => {
      const { startDate, endDate } = localWindow(sprint);
      return startDate <= today && endDate >= from && isThere(promise, localKey(from), localKey(today));
    }))
    .map((same) => {
      const part = same[same.length - 1];
      const days = daysTogether(same, kept, from, RECENT_DAYS, today, { logged, broken });
      return {
        id: part.promise.id,
        text: part.promise.text,
        color: part.look.color,
        icon: part.look.icon,
        experiment: part.sprint.name,
        ...keptTotal(same, kept, from, today),
        days,
        notRecorded: days.filter((day) => day.state === "unknown").length,
        archivedOn: part.promise.archivedOn ?? null,
      };
    });

  return {
    from: localKey(from),
    to: localKey(today),
    current: keptTotal(parts, kept, from, today),
    previous: keptTotal(parts, kept, addDays(previousTo, 1 - RECENT_DAYS), previousTo),
    streak: { current: streak.current, best: streak.best },
    gaps: gaps.reverse(),
    promises,
  };
}

export type Statistics = ReturnType<typeof buildStatistics>;
