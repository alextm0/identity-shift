"use client";

import { useState, useMemo, useEffect } from "react";
import { endOfMonth, parse, startOfMonth } from "date-fns";
import { toast } from "sonner";
import { createMonthlyReviewAction } from "@/actions/reviews";
import { usePersonNow } from "@/components/layout/person-now";
import { DotLoader } from "@/components/motion/dot-loader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Textarea } from "@/components/ui/textarea";
import { DesiredIdentityStatus } from "@/lib/enums";
import { DailyLog, SprintWithDetails, MonthlyReviewWithTypedFields, PromiseLog } from "@/lib/types";
import { calculateMonthlySummary } from "@/use-cases/monthly-summary";
import { Figures } from "./figures";
import { IntegrityMirror } from "./integrity-mirror";
import { MonthlyCalendarHeatmap } from "./monthly-calendar-heatmap";
import { MonthlyWeeklyTrend } from "./monthly-weekly-trend";

const IDENTITY_OPTIONS = [
  { value: DesiredIdentityStatus.YES, label: "Yes" },
  { value: DesiredIdentityStatus.PARTIALLY, label: "Partly" },
  { value: DesiredIdentityStatus.NO, label: "No" },
];

interface MonthlyReviewPanelNewProps {
  activeSprint: SprintWithDetails;
  monthlyLogs: DailyLog[];
  promiseLogs: PromiseLog[];
  monthStr: string;
  latestReview?: MonthlyReviewWithTypedFields;
}

export function MonthlyReviewPanelNew({
  activeSprint,
  monthlyLogs,
  promiseLogs,
  monthStr,
  latestReview,
}: MonthlyReviewPanelNewProps) {
  const now = usePersonNow();
  const [isPending, setIsPending] = useState(false);
  const [whoWereYou, setWhoWereYou] = useState("");
  const [desiredIdentity, setDesiredIdentity] = useState<DesiredIdentityStatus>(DesiredIdentityStatus.PARTIALLY);
  const [oneChange, setOneChange] = useState("");
  const [selfRating, setSelfRating] = useState(5);

  // Load existing review data when latestReview changes
  useEffect(() => {
    if (latestReview) {
      setWhoWereYou(latestReview.whoWereYou || "");
      setDesiredIdentity((latestReview.desiredIdentity as DesiredIdentityStatus) || DesiredIdentityStatus.PARTIALLY);
      setOneChange(latestReview.oneChange || "");
      const saved = (latestReview.perceivedProgress as { overall?: number } | null | undefined)?.overall;
      setSelfRating(typeof saved === "number" && saved >= 1 && saved <= 10 ? saved : 5);
    } else {
      setWhoWereYou("");
      setDesiredIdentity(DesiredIdentityStatus.PARTIALLY);
      setOneChange("");
      setSelfRating(5);
    }
  }, [latestReview]);

  const summary = useMemo(() => {
    const parsedDate = parse(monthStr, "yyyy-MM", new Date());
    const monthStart = startOfMonth(parsedDate);
    const monthEnd = endOfMonth(parsedDate);

    return calculateMonthlySummary(monthlyLogs, activeSprint, promiseLogs, monthStart, monthEnd, now);
  }, [monthlyLogs, activeSprint, promiseLogs, monthStr, now]);

  // Calculate reality rating from data
  const realityRating = useMemo(() => {
    const promisesKeptWeight = summary.promisesKeptRatio * 10 * 0.5;
    const daysLoggedWeight = (summary.daysLogged / (summary.daysToLog || 1)) * 10 * 0.3;
    const goalsWeight = summary.goalSummaries.length > 0
      ? (summary.goalSummaries.reduce((sum, g) => sum + g.ratio, 0) / summary.goalSummaries.length) * 10 * 0.2
      : 0;

    return Math.min(10, promisesKeptWeight + daysLoggedWeight + goalsWeight);
  }, [summary]);

  async function handleSaveReview() {
    setIsPending(true);
    try {
      const result = await createMonthlyReviewAction({
        sprintId: activeSprint.id,
        month: monthStr,
        whoWereYou,
        desiredIdentity,
        perceivedProgress: { overall: selfRating },
        actualProgress: {
          progressRatio: realityRating / 10,
          evidenceRatio: summary.daysLogged / (summary.daysToLog || 1) * 100
        },
        oneChange
      });
      if (result.success) toast.success("Month saved");
      else toast.error(result.error);
    } catch (error) {
      toast.error("Could not save. Check your connection and try again.");
      console.error(error);
    } finally {
      setIsPending(false);
    }
  }

  const percent = (ratio: number) => `${(ratio * 100).toFixed(0)}%`;
  const nothingLogged = monthlyLogs.length === 0;

  return (
    <>
      <Figures
        label="This month in numbers"
        figures={[
          {
            label: "Promises kept",
            value: summary.totalPromisesKept,
            unit: `of ${summary.totalPromisesTarget}`,
            note: percent(summary.promisesKeptRatio),
          },
          {
            label: "Days logged",
            value: summary.daysLogged,
            unit: `of ${summary.daysToLog}`,
            note: percent(summary.daysLogged / (summary.daysToLog || 1)),
          },
          { label: "Longest streak", value: summary.longestStreak, unit: summary.longestStreak === 1 ? "day" : "days" },
          { label: "Average energy", value: summary.avgEnergy?.toFixed(1) ?? "–", unit: "of 5" },
        ]}
      />

      <MonthlyCalendarHeatmap
        calendarData={summary.calendarData}
        experimentStart={activeSprint.startDate}
        experimentEnd={activeSprint.endDate}
      />
      <MonthlyWeeklyTrend weeklySummaries={summary.weeklySummaries} />

      <IntegrityMirror
        selfRating={selfRating}
        realityRating={realityRating}
        onSelfRatingChange={setSelfRating}
      />

      <section aria-labelledby="look-title" className="space-y-5">
        <h2 id="look-title" className="diri-title text-ink">In your words</h2>
        <div className="space-y-2">
          <Label htmlFor="who" className="block">Who were you this month?</Label>
          <Textarea
            id="who"
            value={whoWereYou}
            onChange={(e) => setWhoWereYou(e.target.value)}
            placeholder="What you did, and what you put off"
            className="min-h-28"
          />
        </div>
        <div className="space-y-2">
          <p id="identity-label" className="diri-body font-medium text-ink">Is that who you want to be?</p>
          <Segmented
            labelledBy="identity-label"
            value={desiredIdentity}
            onChange={setDesiredIdentity}
            options={IDENTITY_OPTIONS}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="month-change" className="block">One change for next month</Label>
          <Input
            id="month-change"
            value={oneChange}
            onChange={(e) => setOneChange(e.target.value)}
            placeholder="One habit or limit to adjust"
          />
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button
            type="button"
            size="lg"
            onClick={handleSaveReview}
            disabled={isPending || nothingLogged}
            aria-busy={isPending}
            aria-describedby={nothingLogged ? "save-hint" : undefined}
          >
            {isPending && <DotLoader label="Saving" />}
            Save month
          </Button>
          {nothingLogged && (
            <p id="save-hint" className="diri-caption text-ink-secondary">No day was logged in this month.</p>
          )}
        </div>
      </section>
    </>
  );
}
