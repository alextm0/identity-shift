import type { GoalRecord } from "@/use-cases/year";
import { cn } from "@/lib/utils";
import { keptShade } from "./kept";

const WEEKS_SHOWN = 16;

/** What was done about a goal: one square per week, and how much was kept. */
export function GoalRecordRow({ record }: { record?: GoalRecord }) {
  if (!record || record.target === 0) {
    return (
      <p className="diri-caption text-ink-secondary">
        {record ? "The record starts with your first logged day." : "No experiment has served this goal yet."}
      </p>
    );
  }
  const weeks = record.weeks.filter((w) => w.target > 0).slice(-WEEKS_SHOWN);
  const percent = Math.round((record.kept / record.target) * 100);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-4">
        <div aria-hidden className="flex flex-wrap gap-[3px]">
          {weeks.map((w) => (
            <span
              key={w.week}
              title={`Week of ${w.week}: ${w.kept} of ${w.target} kept`}
              className={cn("size-3.5 rounded-[3px]", w.kept === 0 ? "border border-ink-muted" : keptShade(w.kept / w.target))}
            />
          ))}
        </div>
        <p className="diri-body shrink-0 tabular-nums text-ink">{percent}% kept</p>
      </div>
      <p className="diri-caption wrap-anywhere text-ink-secondary">
        {record.kept} of {record.target} promises in {weeks.length === 1 ? "1 week" : `${weeks.length} weeks`}.{" "}
        {record.experiments.map((e) => e.name).join(", ")}
      </p>
    </div>
  );
}
