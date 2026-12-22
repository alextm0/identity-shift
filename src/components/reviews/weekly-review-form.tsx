"use client";

import { useState } from "react";
import { endOfWeek, format } from "date-fns";
import { usePersonNow } from "@/components/layout/person-now";
import { DotLoader } from "@/components/motion/dot-loader";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { OneChangeSelector, oneChangeLabel } from "./one-change-selector";
import { useWeeklyReview } from "@/hooks/use-weekly-review";
import { calculateABS } from "@/use-cases/anti-bullshit";
import { generateAlerts } from "@/use-cases/alerts";
import { OneChangeOption } from "@/lib/enums";
import type { WeeklySummary } from "@/use-cases/weekly-summary";
import type { DailyLog, SprintWithDetails, WeeklyReview } from "@/lib/types";

interface WeeklyReviewFormProps {
  activeSprint: SprintWithDetails;
  weeklyLogs: DailyLog[];
  summary: WeeklySummary;
  allReviews: WeeklyReview[];
}

/**
 * The one decision of the week: pick exactly one change and save it.
 * Shows the saved choice instead of the form once this week has a review.
 */
export function WeeklyReviewForm({ activeSprint, weeklyLogs, summary, allReviews }: WeeklyReviewFormProps) {
  const { createWeeklyReview, isPending } = useWeeklyReview();
  const [oneChange, setOneChange] = useState<string>("");
  const [reason, setReason] = useState("");

  const weekEnd = endOfWeek(usePersonNow(), { weekStartsOn: 1 });
  const weekKey = format(weekEnd, "yyyy-MM-dd");
  const thisWeeksReview = allReviews.find(
    (r) => format(new Date(r.weekEndDate), "yyyy-MM-dd") === weekKey
  );

  if (thisWeeksReview) {
    return (
      <section aria-labelledby="change-title" className="space-y-3">
        <h2 id="change-title" className="diri-title text-ink">This week&apos;s one change</h2>
        <div className="diri-surface-2 rounded-2xl px-4 py-3.5">
          <p className="diri-body text-ink">{oneChangeLabel(thisWeeksReview.oneChange)}</p>
          {thisWeeksReview.changeReason && (
            <p className="diri-body mt-0.5 break-words text-ink-secondary">{thisWeeksReview.changeReason}</p>
          )}
          <p className="diri-caption mt-2 text-ink-secondary">Review saved</p>
        </div>
      </section>
    );
  }

  const handleSave = async () => {
    if (!oneChange) return;
    const progressRatios = Object.fromEntries(
      Object.entries(summary.prioritySummary).map(([id, p]) => [id, p.ratio])
    );
    const withNote = weeklyLogs.filter((l) => (l.proof || l.note)?.trim()).length;
    const evidenceRatio = weeklyLogs.length > 0 ? Math.round((withNote / weeklyLogs.length) * 100) : 0;

    await createWeeklyReview({
      sprintId: activeSprint.id,
      weekEndDate: weekEnd,
      progressRatios,
      evidenceRatio,
      antiBullshitScore: calculateABS(summary.motionUnits, summary.actionUnits),
      alerts: generateAlerts(weeklyLogs, summary),
      oneChange: oneChange as OneChangeOption,
      changeReason: reason.trim() || undefined,
    });
  };

  return (
    <section className="space-y-4">
      <div>
        <h2 id="change-title" className="diri-title text-ink">One change for next week</h2>
        <p className="diri-body mt-0.5 text-ink-secondary">Pick exactly one. A bad week does not need a new plan.</p>
      </div>
      <OneChangeSelector labelledBy="change-title" value={oneChange} onChange={setOneChange} />
      <div className="space-y-2">
        <Label htmlFor="change-reason" className="block">
          Why this change? <span className="font-normal text-ink-muted">Optional</span>
        </Label>
        <Textarea
          id="change-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={500}
        />
      </div>
      <Button
        type="button"
        size="lg"
        onClick={handleSave}
        disabled={!oneChange || isPending}
        aria-busy={isPending}
        className="w-full sm:w-auto"
      >
        {isPending && <DotLoader label="Saving" />}
        Save weekly review
      </Button>
    </section>
  );
}
