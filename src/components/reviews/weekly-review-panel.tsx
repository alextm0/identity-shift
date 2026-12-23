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
import { calculateWeeklySummary } from "@/use-cases/weekly-summary";
import { DailyLog, SprintWithDetails, WeeklyReview, PromiseLog } from "@/lib/types";

interface WeeklyReviewPanelProps {
  activeSprint?: SprintWithDetails;
  weeklyLogs: DailyLog[];
  promiseLogs: PromiseLog[];
  allReviews: WeeklyReview[];
  /** The review of the week that is up for review. */
  review: WeeklyReview | null;
}

export function WeeklyReviewPanel({ activeSprint, weeklyLogs, promiseLogs, allReviews, review }: WeeklyReviewPanelProps) {
  const now = usePersonNow();
  const summary = useMemo(
    () => (activeSprint ? calculateWeeklySummary(weeklyLogs, activeSprint, promiseLogs, now) : null),
    [weeklyLogs, activeSprint, promiseLogs, now]
  );
  const monday = localKey(startOfWeek(now, { weekStartsOn: 1 }));
  const daysToLog = daysToWrite(
    Array.from({ length: 7 }, (_, i) => shiftDay(monday, i)), activeSprint?.daysOff, new Set(weeklyLogs.map((log) => dayKey(log.date)))
  );
  const avgEnergy = averageEnergy(weeklyLogs);
  const hasRecord = weeklyLogs.length > 0 || promiseLogs.some((p) => p.completed);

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
          <WeeklyProgressChart promiseLogs={promiseLogs} weeklyLogs={weeklyLogs} weekTarget={summary?.totalPromisesTarget ?? 0} />
        )}
        <WeeklyEntriesTable weeklyLogs={weeklyLogs} promiseLogs={promiseLogs} daysOff={activeSprint?.daysOff} />
      </section>

      {summary && summary.goalSummaries.length > 0 && (
        <PromisesByGoalTable goalSummaries={summary.goalSummaries} />
      )}

      <WeeklyHistory reviews={allReviews} />
    </>
  );
}
