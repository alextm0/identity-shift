import type { DailyLog, PromiseLog, SprintWithDetails } from "@/lib/types";
import { ProgressBar } from "@/components/ui/progress-bar";
import { calculateSprintSummary } from "@/use-cases/sprint-summary";
import { dateRange } from "./date-range";

interface SprintMetricsPanelProps {
  sprint: SprintWithDetails;
  dailyLogs: DailyLog[];
  promiseLogs: PromiseLog[];
  /** The person's own time. */
  now: Date;
}

const percent = (ratio: number) => `${Math.round(ratio * 100)}%`;

export function SprintMetricsPanel({ sprint, dailyLogs, promiseLogs, now }: SprintMetricsPanelProps) {
  const summary = calculateSprintSummary(dailyLogs, sprint, promiseLogs, now);
  const { totalPromisesKept: kept, totalPromisesTarget: target } = summary;

  const { elapsedDays, sprintDurationDays: length } = summary;
  const running = elapsedDays > 0 && elapsedDays < length;

  const stats = [
    { label: "Promises kept", value: kept, of: target, note: `${percent(target > 0 ? kept / target : 0)} of the total` },
    { label: "Days logged", value: summary.logsCount, of: summary.daysToLog, note: running ? "so far" : "of all days" },
    { label: "Kept a day", value: summary.velocity.toFixed(1), note: "on average" },
    summary.avgEnergy === null
      ? { label: "Energy", value: "–", note: "not logged" }
      : { label: "Energy", value: summary.avgEnergy.toFixed(1), of: 5, note: "on average" },
  ];

  return (
    <>
      <section aria-labelledby="stats-title" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 id="stats-title" className="diri-title text-ink">
            {dateRange(sprint.startDate, sprint.endDate)}
          </h2>
          <p className="diri-caption tabular-nums text-ink-secondary">
            {elapsedDays === 0 ? "Not started yet" : running ? `Day ${elapsedDays} of ${length}` : `${length} days`}
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border bg-clip-padding sm:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="flex flex-col bg-surface-2 p-4">
              <dt className="diri-caption text-ink-secondary">{stat.label}</dt>
              <dd className="diri-display mt-1 tabular-nums text-ink">
                {stat.value}
                {stat.of !== undefined && <span className="diri-body font-normal tracking-normal text-ink-muted"> of {stat.of}</span>}
              </dd>
              <dd className="diri-caption text-ink-muted">{stat.note}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="promises-title" className="flex flex-col gap-3">
        <h2 id="promises-title" className="diri-title text-ink">Promise by promise</h2>
        {summary.goalSummaries.length > 0 ? (
          <div className="diri-surface-2 divide-y divide-border rounded-2xl">
            {summary.goalSummaries.map((goal) => (
              <div key={goal.goalId} className="flex flex-col gap-4 px-4 py-4">
                {goal.goalText !== sprint.name && (
                  <div className="diri-caption flex items-baseline justify-between gap-4 text-ink-muted">
                    <h3 className="min-w-0 wrap-anywhere">{goal.goalText}</h3>
                    {goal.promises.length > 1 && (
                      <p className="shrink-0 tabular-nums">{goal.totalKept} of {goal.totalTarget}, {percent(goal.ratio)}</p>
                    )}
                  </div>
                )}
                {goal.promises.map((promise) => (
                  <div key={promise.promiseId} className="flex flex-col gap-2.5">
                    <div className="diri-body flex items-baseline justify-between gap-4">
                      <p className="min-w-0 wrap-anywhere text-ink">{promise.label}</p>
                      <p className="shrink-0 tabular-nums text-ink-secondary">{promise.actual} of {promise.target}</p>
                    </div>
                    <ProgressBar
                      label={`${promise.label}: ${promise.actual} of ${promise.target} in the whole experiment`}
                      value={promise.ratio * 100}
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <p className="diri-body text-ink-secondary">This experiment has no promises.</p>
        )}
      </section>
    </>
  );
}
