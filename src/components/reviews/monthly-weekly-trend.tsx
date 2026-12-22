"use client";

import { format } from "date-fns";
import type { WeeklySummaryForMonth } from "@/use-cases/monthly-summary";
import { KeptBarChart, type KeptBar } from "./kept-bar-chart";

/** The share of promises kept in each week of the month. */
export function MonthlyWeeklyTrend({ weeklySummaries }: { weeklySummaries: WeeklySummaryForMonth[] }) {
  if (weeklySummaries.every((week) => week.committed === 0)) return null;

  const bars: KeptBar[] = weeklySummaries.map((week) => {
    const planned = week.committed > 0;
    const percent = `${Math.round(week.ratio * 100)}%`;
    return {
      tick: format(week.weekStart, "MMM d"),
      subtick: planned ? `${week.kept} of ${week.committed}` : "–",
      value: Math.min(1, week.ratio),
      cap: planned ? percent : "",
      title: `Week ${week.weekNumber}, from ${format(week.weekStart, "MMMM d")}`,
      detail: planned ? `${week.kept} of ${week.committed} kept, ${percent}` : "Nothing planned",
    };
  });

  return (
    <section aria-labelledby="weeks-title" className="space-y-3">
      <h2 id="weeks-title" className="diri-title text-ink">Week by week</h2>
      <KeptBarChart bars={bars} target={1} targetLabel="Every promise kept" />
    </section>
  );
}
