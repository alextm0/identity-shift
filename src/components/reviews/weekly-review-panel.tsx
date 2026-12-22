"use client";

import { useMemo } from "react";
import Link from "next/link";
import { usePersonNow } from "@/components/layout/person-now";
import { Button } from "@/components/ui/button";
import { Figures } from "./figures";
import { WeeklyEntriesTable } from "./weekly-entries-table";
import { PromisesByGoalTable } from "./promises-by-goal-table";
import { WeeklyProgressChart } from "./weekly-progress-chart";
import { WeeklyReviewForm } from "./weekly-review-form";
import { WeeklyHistory } from "./weekly-history";
import { averageEnergy } from "@/use-cases/energy";
import { calculateWeeklySummary } from "@/use-cases/weekly-summary";
import { DailyLog, SprintWithDetails, WeeklyReview, PromiseLog } from "@/lib/types";

interface WeeklyReviewPanelProps {
  activeSprint?: SprintWithDetails;
  weeklyLogs: DailyLog[];
  promiseLogs: PromiseLog[];
  allReviews?: WeeklyReview[];
}

export function WeeklyReviewPanel({ activeSprint, weeklyLogs, promiseLogs, allReviews = [] }: WeeklyReviewPanelProps) {
  const now = usePersonNow();
  const summary = useMemo(
    () => (activeSprint ? calculateWeeklySummary(weeklyLogs, activeSprint, promiseLogs, now) : null),
    [weeklyLogs, activeSprint, promiseLogs, now]
  );
  const avgEnergy = averageEnergy(weeklyLogs);
  const hasRecord = weeklyLogs.length > 0 || promiseLogs.some((p) => p.completed);

  return (
    <>
      <Figures
        label="This week in numbers"
        figures={[
          { label: "Promises kept", value: summary?.totalPromisesKept ?? 0, unit: `of ${summary?.totalPromisesTarget ?? 0}` },
          { label: "Days logged", value: weeklyLogs.length, unit: "of 7" },
          { label: "Average energy", value: avgEnergy?.toFixed(1) ?? "–", unit: "of 5" },
        ]}
      />

      <section aria-labelledby="days-title" className="space-y-4">
        <h2 id="days-title" className="diri-title text-ink">Day by day</h2>
        {hasRecord && (
          <WeeklyProgressChart promiseLogs={promiseLogs} weeklyLogs={weeklyLogs} weekTarget={summary?.totalPromisesTarget ?? 0} />
        )}
        <WeeklyEntriesTable weeklyLogs={weeklyLogs} promiseLogs={promiseLogs} />
      </section>

      {summary && summary.goalSummaries.length > 0 && (
        <PromisesByGoalTable goalSummaries={summary.goalSummaries} />
      )}

      {activeSprint && summary ? (
        <WeeklyReviewForm
          activeSprint={activeSprint}
          weeklyLogs={weeklyLogs}
          summary={summary}
          allReviews={allReviews}
        />
      ) : (
        <section className="diri-surface-2 rounded-2xl p-5">
          <h2 className="diri-title text-ink">Nothing is running</h2>
          <p className="diri-body mt-0.5 mb-4 text-ink-secondary">Start an experiment to save a weekly review.</p>
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link href="/dashboard/start">Start an experiment</Link>
          </Button>
        </section>
      )}

      <WeeklyHistory reviews={allReviews} />
    </>
  );
}
