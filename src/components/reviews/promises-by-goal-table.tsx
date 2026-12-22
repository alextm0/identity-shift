"use client";

import { Check, CircleAlert, X } from "lucide-react";
import { ProgressBar } from "@/components/ui/progress-bar";
import type { GoalSummary, PromiseSummary } from "@/use-cases/weekly-summary";
import { cn } from "@/lib/utils";

const STATUS = {
  "on-track": { label: "On track", icon: Check, color: "text-status-active-ink", tone: "active" },
  "at-risk": { label: "At risk", icon: CircleAlert, color: "text-status-waiting-ink", tone: "waiting" },
  missed: { label: "Missed", icon: X, color: "text-ink-secondary", tone: "neutral" },
} as const;

function PromiseRow({ promise }: { promise: PromiseSummary }) {
  const status = STATUS[promise.status];
  return (
    <li className="space-y-1.5 px-4 py-3">
      <div className="flex items-start justify-between gap-4">
        <p className="diri-body min-w-0 break-words text-ink">{promise.label}</p>
        <p className="diri-body shrink-0 tabular-nums text-ink-secondary">{promise.actual} of {promise.target}</p>
      </div>
      <div className="flex items-center gap-3">
        <ProgressBar
          label={`${promise.label}: ${promise.actual} of ${promise.target} this week`}
          value={promise.ratio * 100}
          tone={status.tone}
          className="flex-1"
        />
        <p className={cn("diri-caption flex w-18 shrink-0 items-center justify-end gap-1", status.color)}>
          <status.icon className="size-3.5" aria-hidden />
          {status.label}
        </p>
      </div>
    </li>
  );
}

/** What was promised for each goal this week, and how much of it was kept. */
export function PromisesByGoalTable({ goalSummaries }: { goalSummaries: GoalSummary[] }) {
  return (
    <section aria-labelledby="goals-title" className="space-y-4">
      <h2 id="goals-title" className="diri-title text-ink">Promises</h2>
      {goalSummaries.map((goal) => (
        <div key={goal.goalId} className="space-y-2">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="diri-body min-w-0 break-words text-ink-secondary">{goal.goalText}</h3>
            <p className="diri-caption shrink-0 tabular-nums text-ink-secondary">
              {goal.totalKept} of {goal.totalTarget}, {Math.round(goal.ratio * 100)}%
            </p>
          </div>
          <ul className="diri-surface-2 divide-y divide-border rounded-2xl">
            {goal.promises.map((promise) => <PromiseRow key={promise.promiseId} promise={promise} />)}
          </ul>
        </div>
      ))}
    </section>
  );
}
