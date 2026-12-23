import { addDays, format, min } from "date-fns";
import { and, eq, gte, lte } from "drizzle-orm";
import { getDailyLogs } from "@/data-access/daily-logs";
import { getWeeklyReviews } from "@/data-access/reviews";
import { getSprints } from "@/data-access/sprints";
import { getRequiredSession } from "@/lib/auth/server";
import { dayKey, stableDay } from "@/lib/date-utils";
import { db } from "@/lib/db";
import { promiseLog } from "@/lib/db/schema";
import { getUserNow } from "@/lib/user-time-zone";
import { getDays } from "@/queries/days";
import { generateAlerts } from "@/use-cases/alerts";
import { calculateABS } from "@/use-cases/anti-bullshit";
import { sprintOnDay, sprintsOnDay } from "@/use-cases/day";
import { daysToWrite } from "@/use-cases/days-off";
import { keptTotal } from "@/use-cases/kept-total";
import { keptDays, localDay } from "@/use-cases/promise-days";
import { changeBefore, reviewWeek, weekOf, weekToReview } from "@/use-cases/week-review";
import { calculateWeeklySummary, type WeeklySummary } from "@/use-cases/weekly-summary";

/** What the record says about the week that ends on this Sunday (YYYY-MM-DD). */
export async function getWeekNumbers(userId: string, week: string) {
  const sunday = localDay(week);
  const keys = Array.from({ length: 7 }, (_, i) => format(addDays(sunday, i - 6), "yyyy-MM-dd"));
  const [now, sprints, allLogs, rows] = await Promise.all([
    getUserNow(userId),
    getSprints(userId),
    getDailyLogs(userId, 10000),
    db.select().from(promiseLog).where(and(
      eq(promiseLog.userId, userId), gte(promiseLog.date, addDays(new Date(`${keys[0]}T00:00:00Z`), -1)), lte(promiseLog.date, addDays(new Date(`${week}T00:00:00Z`), 1))
    )),
  ]);
  const inWeek = (day: Date | string) => keys.includes(dayKey(day));
  const logs = allLogs.filter((log) => inWeek(log.date));
  const marks = rows.map((row) => ({ ...row, date: stableDay(row.date) })).filter((row) => inWeek(row.date));

  // One can end and the next one start in the same week: both count. The week is filed under the latest.
  const ran = [...new Set(keys.flatMap((key) => sprintsOnDay(sprints, key)))];
  const sprint = [...keys].reverse().map((key) => sprintOnDay(sprints, key)).find((s) => s !== undefined);
  const { kept, target } = keptTotal(
    ran.flatMap((s) => s.goals.flatMap((goal) => goal.promises.map((promise) => ({ promise, sprint: s })))), keptDays(marks), localDay(keys[0]), sunday
  );
  const summaries = ran.map((s) => calculateWeeklySummary(logs, s, marks, min([now, sunday])));
  const total = (of: (summary: WeeklySummary) => number) => summaries.reduce((sum, summary) => sum + of(summary), 0);
  const summary: WeeklySummary | null = summaries.length === 0 ? null : {
    ...summaries[0], // the units and the energy come from the logs, so they are the same in each
    prioritySummary: Object.assign({}, ...summaries.map((s) => s.prioritySummary)),
    totalPromisesKept: kept,
    totalPromisesTarget: target,
    promisesAtRisk: total((s) => s.promisesAtRisk),
  };
  const withNote = logs.filter((log) => (log.proof || log.note)?.trim()).length;
  return {
    sprintId: sprint?.id ?? null,
    kept,
    target,
    numbers: {
      progressRatios: summary ? Object.fromEntries(Object.entries(summary.prioritySummary).filter(([, p]) => p.target > 0).map(([id, p]) => [id, p.ratio])) : {},
      evidenceRatio: logs.length > 0 ? Math.round((withNote / logs.length) * 100) : 0,
      antiBullshitScore: summary ? calculateABS(summary.motionUnits, summary.actionUnits) : 100,
      alerts: summary ? generateAlerts(logs, summary, daysToWrite(keys, sprints[0]?.daysOff, new Set(logs.map((log) => dayKey(log.date))))) : [],
    },
  };
}

/** Everything the review of one week needs. */
export async function getWeekReview(asked?: string) {
  const { user } = await getRequiredSession();
  const [now, { today, days, daysOff }, reviews] = await Promise.all([getUserNow(user.id), getDays(), getWeeklyReviews(user.id)]);
  // A week that was reviewed can be opened again, to put something right
  const week = asked && reviews.some((review) => reviewWeek(review.weekEndDate) === asked)
    ? asked
    : weekToReview(now, reviews, days.filter((day) => day.logged).map((day) => day.key));
  const { kept, target } = await getWeekNumbers(user.id, week);
  return {
    week,
    /** The week has ended, so the change is for the one that is running. */
    isOver: week < today,
    /** It is still running, so its change starts when it ends. */
    isAhead: week > today,
    kept,
    target,
    record: weekOf(days, week, today, daysOff),
    saved: reviews.find((review) => reviewWeek(review.weekEndDate) === week) ?? null,
    before: changeBefore(reviews, week),
  };
}

export type WeekReview = Awaited<ReturnType<typeof getWeekReview>>;
