"use client";

import { useState } from "react";
import { endOfWeek, format } from "date-fns";
import { GlassPanel } from "@/components/dashboard/glass-panel";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { OneChangeSelector } from "./one-change-selector";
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

  const weekEnd = endOfWeek(new Date(), { weekStartsOn: 1 });
  const weekKey = format(weekEnd, "yyyy-MM-dd");
  const thisWeeksReview = allReviews.find(
    (r) => format(new Date(r.weekEndDate), "yyyy-MM-dd") === weekKey
  );

  if (thisWeeksReview) {
    return (
      <GlassPanel className="p-6 space-y-2">
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">This week&apos;s one change</p>
        <p className="text-lg font-bold uppercase tracking-tight text-focus-violet">
          {thisWeeksReview.oneChange.replace(/_/g, " ")}
        </p>
        {thisWeeksReview.changeReason && (
          <p className="text-sm text-white/60">{thisWeeksReview.changeReason}</p>
        )}
        <p className="text-[10px] font-mono text-white/30 uppercase tracking-widest">Review saved</p>
      </GlassPanel>
    );
  }

  const handleSave = async () => {
    if (!oneChange) return;
    const progressRatios = Object.fromEntries(
      Object.entries(summary.prioritySummary).map(([id, p]) => [id, p.ratio])
    );
    const withNote = weeklyLogs.filter((l) => l.note && l.note.trim().length > 0).length;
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
    <GlassPanel className="p-6 space-y-6">
      <div>
        <h3 className="font-mono text-xs uppercase tracking-widest text-white/40">One change for next week</h3>
        <p className="text-sm text-white/60 mt-2">Pick exactly one. A bad week does not need a new plan.</p>
      </div>
      <OneChangeSelector value={oneChange} onChange={setOneChange} />
      <Textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={500}
        placeholder="Why this change? (optional)"
        className="bg-white/5 border-white/10 text-sm text-white rounded-xl"
      />
      <Button
        type="button"
        onClick={handleSave}
        disabled={!oneChange || isPending}
        className="w-full md:w-auto h-14 px-12 font-bold rounded-2xl bg-action-emerald hover:bg-action-emerald/90 text-[#09090b] uppercase"
      >
        {isPending ? "Saving..." : "Save weekly review"}
      </Button>
    </GlassPanel>
  );
}
