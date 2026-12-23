import Link from "next/link";
import type { GoalRecord } from "@/use-cases/year";
import { cn } from "@/lib/utils";
import { keptShade } from "./kept";

const WEEKS_SHOWN = 16;

/** What was done about a goal: one square per week, and how much was kept. */
export function GoalRecordRow({ record }: { record?: GoalRecord }) {
  if (!record) return <p className="diri-caption text-ink-secondary">No experiment has served this goal yet.</p>;
  if (record.target === 0) {
    return (
      <div>
        <p className="diri-caption text-ink-secondary">The record starts with your first logged day.</p>
        <Served experiments={record.experiments} />
      </div>
    );
  }
  const owing = record.weeks.filter((w) => w.target > 0);
  const counted = owing.length;
  const weeks = owing.slice(-WEEKS_SHOWN);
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
      <p className="diri-caption tabular-nums text-ink-secondary">
        {record.kept} of {record.target} promises in {counted === 1 ? "1 week" : `${counted} weeks`}
      </p>
      <Served experiments={record.experiments} />
    </div>
  );
}

/** The experiments that served a goal, the open one first. */
function Served({ experiments }: Pick<GoalRecord, "experiments">) {
  return (
    <ul>
      {[...experiments].sort((a, b) => Number(b.active) - Number(a.active)).map((e) => (
        <li key={e.id}>
          <Link
            href={`/dashboard/sprint/${e.id}`}
            className="diri-body diri-focus flex min-h-11 items-center justify-between gap-4 group rounded-lg text-ink md:min-h-9"
          >
            <span className="min-w-0 wrap-anywhere underline decoration-border underline-offset-4 group-hover:decoration-current">{e.name}</span>
            <span className="diri-caption shrink-0 text-ink-secondary">{e.active ? "Running" : "Ended"}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
