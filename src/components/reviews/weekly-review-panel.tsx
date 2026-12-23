"use client";

import { useMemo } from "react";
import { startOfWeek } from "date-fns";
import { usePersonNow } from "@/components/layout/person-now";
import { Figures } from "./figures";
import { WeeklyEntriesTable } from "./weekly-entries-table";
import { PromisesByGoalTable } from "./promises-by-goal-table";
import { WeeklyProgressChart } from "./weekly-progress-chart";
import { ThisWeekReview } from "./this-week-review";
import { WeeklyHistory } from "./weekly-history";
import { dayKey } from "@/lib/date-utils";
import { daysToWrite, shiftDay } from "@/use-cases/days-off";
import { localKey } from "@/use-cases/promise-days";
import { averageEnergy } from "@/use-cases/energy";
import { keptOnDay } from "@/use-cases/streaks";
import { calculateWeekTotal, sprintsOfWeek } from "@/use-cases/week-total";
import { DailyLog, SprintWithDetails, WeeklyReview, PromiseLog } from "@/lib/types";
import type { DayRange } from "@/lib/user-settings";

interface WeeklyReviewPanelProps {
  /** All of them: more than one can have run this week. */
  sprints: SprintWithDetails[];
  daysOff?: DayRange[];
  weeklyLogs: DailyLog[];
  promiseLogs: PromiseLog[];
  allReviews: WeeklyReview[];
  /** The review of the week that is up for review. */
  review: WeeklyReview | null;
}

export function WeeklyReviewPanel({ sprints, daysOff, weeklyLogs, promiseLogs, allReviews, review }: WeeklyReviewPanelProps) {
  const now = usePersonNow();
  const monday = localKey(startOfWeek(now, { weekStartsOn: 1 }));
  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => shiftDay(monday, i)), [monday]);
  const summary = useMemo(
    () => calculateWeekTotal(weeklyLogs, sprintsOfWeek(sprints, week), promiseLogs, now),
    [weeklyLogs, sprints, promiseLogs, now, week]
  );
  const daysToLog = daysToWrite(week, daysOff, new Set(weeklyLogs.map((log) => dayKey(log.date))));
  const avgEnergy = averageEnergy(weeklyLogs);
  const hasRecord = weeklyLogs.length > 0 || promiseLogs.some((p) => p.completed);
  const keptOn = useMemo(() => keptOnDay(sprints.flatMap((sprint) => sprint.goals.flatMap((goal) => goal.promises.map((promise) => ({ promise, sprint })))), promiseLogs), [sprints, promiseLogs]);

  return (
    <>
      <ThisWeekReview review={review} />

      <Figures
        label="This week in numbers"
        figures={[
          { label: "Promises kept", value: summary?.totalPromisesKept ?? 0, unit: `of ${summary?.totalPromisesTarget ?? 0}` },
          { label: "Days logged", value: weeklyLogs.length, unit: `of ${daysToLog}` },
          { label: "Average energy", value: avgEnergy?.toFixed(1) ?? "–", unit: "of 5" },
        ]}
      />

      <section aria-labelledby="days-title" className="space-y-4">
        <h2 id="days-title" className="diri-title text-ink">Day by day</h2>
        {hasRecord && (
          <WeeklyProgressChart keptOn={keptOn} weeklyLogs={weeklyLogs} weekTarget={summary?.totalPromisesTarget ?? 0} />
        )}
        <WeeklyEntriesTable weeklyLogs={weeklyLogs} keptOn={keptOn} daysOff={daysOff} />
      </section>

      {summary && summary.goalSummaries.length > 0 && (
        <PromisesByGoalTable goalSummaries={summary.goalSummaries} />
      )}

      <WeeklyHistory reviews={allReviews} />
    </>
  );
}
