"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { endOfMonth, format, parse, startOfMonth } from "date-fns";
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
import { RateMonth } from "./rate-month";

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

/** The saved rating. Reviews from before there was one for the whole month have none. */
function savedRating(review: MonthlyReviewWithTypedFields) {
  const saved = (review.perceivedProgress as { overall?: number } | null | undefined)?.overall;
  return typeof saved === "number" && saved >= 1 && saved <= 10 ? saved : 5;
}

/** One month. Give it the month as its key: what is typed is read from the saved review only once, so a page that comes back later erases nothing. */
export function MonthlyReviewPanelNew({
  activeSprint,
  monthlyLogs,
  promiseLogs,
  monthStr,
  latestReview,
}: MonthlyReviewPanelNewProps) {
  const now = usePersonNow();
  const [isPending, setIsPending] = useState(false);
  const [whoWereYou, setWhoWereYou] = useState(latestReview?.whoWereYou ?? "");
  const [desiredIdentity, setDesiredIdentity] = useState(
    (latestReview?.desiredIdentity as DesiredIdentityStatus | null | undefined) || DesiredIdentityStatus.PARTIALLY
  );
  const [oneChange, setOneChange] = useState(latestReview?.oneChange ?? "");
  const [rating, setRating] = useState(latestReview ? savedRating(latestReview) : null);
  const selfRating = rating ?? 5;
  const nothingLogged = monthlyLogs.length === 0;

  // The rating comes before the numbers, or they would decide it. Without a logged day there is nothing to hide.
  const [isRated, setIsRated] = useState(Boolean(latestReview));
  const numbers = useRef<HTMLDivElement>(null);
  const justRated = useRef(false);
  useEffect(() => {
    if (isRated && justRated.current) numbers.current?.focus();
  }, [isRated]);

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

  /** True when it is saved. The first save has only the rating. */
  async function save(onlyRating = false) {
    setIsPending(true);
    try {
      const result = await createMonthlyReviewAction({
        sprintId: activeSprint.id,
        month: monthStr,
        ...(!onlyRating && { whoWereYou, desiredIdentity, oneChange }),
        perceivedProgress: { overall: selfRating },
        actualProgress: {
          progressRatio: realityRating / 10,
          evidenceRatio: summary.daysLogged / (summary.daysToLog || 1) * 100
        },
      });
      if (result.success) return true;
      toast.error(result.error);
    } catch (error) {
      toast.error("Could not save. Check your connection and try again.");
      console.error(error);
    } finally {
      setIsPending(false);
    }
    return false;
  }

  async function handleRated() {
    if (!(await save(true))) return;
    justRated.current = true;
    setIsRated(true);
  }

  async function handleSaveReview() {
    if (await save()) toast.success("Month saved");
  }

  const percent = (ratio: number) => `${(ratio * 100).toFixed(0)}%`;

  if (!isRated && !nothingLogged) {
    return (
      <RateMonth
        month={format(parse(monthStr, "yyyy-MM", new Date()), "MMMM")}
        running={monthStr === format(now, "yyyy-MM")}
        value={rating}
        onChange={setRating}
        onDone={handleRated}
        isSaving={isPending}
      />
    );
  }

  return (
    <>
      <div ref={numbers} tabIndex={-1} className="outline-none">
        <Figures
          label="The month in numbers"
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
      </div>

      <MonthlyCalendarHeatmap
        calendarData={summary.calendarData}
        experimentStart={activeSprint.startDate}
        experimentEnd={activeSprint.endDate}
      />
      <MonthlyWeeklyTrend weeklySummaries={summary.weeklySummaries} />

      <IntegrityMirror
        selfRating={selfRating}
        realityRating={realityRating}
        onSelfRatingChange={setRating}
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
