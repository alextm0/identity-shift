import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { GoalRecord } from "@/use-cases/year";
import { cn } from "@/lib/utils";
import { keptShade } from "./kept";

const WEEKS_SHOWN = 12;

export const keptShare = (record?: GoalRecord) =>
  record && record.target > 0 ? Math.round((record.kept / record.target) * 100) : null;

/** What was done about a goal: one square per week, the more was kept the stronger. */
export function GoalWeeks({ record }: { record?: GoalRecord }) {
  const weeks = (record?.weeks ?? []).filter((w) => w.target > 0).slice(-WEEKS_SHOWN);
  if (weeks.length === 0) return null;
  return (
    <span aria-hidden className="mt-2 flex flex-wrap gap-[3px]">
      {weeks.map((w) => (
        <span
          key={w.week}
          title={`Week of ${w.week}: ${w.kept} of ${w.target} kept`}
          className={cn("size-3.5 rounded-[3px]", w.kept === 0 ? "border border-ink-muted" : keptShade(w.kept / w.target))}
        />
      ))}
    </span>
  );
}

/** The experiments that served a goal, the open one first. */
export function Served({ experiments }: Pick<GoalRecord, "experiments">) {
  return (
    <ul>
      {[...experiments].sort((a, b) => Number(b.active) - Number(a.active)).map((e) => (
        <li key={e.id}>
          <Link href={`/dashboard/sprint/${e.id}`} className="diri-body diri-focus flex min-h-11 items-center gap-3 rounded-lg text-ink">
            <span aria-hidden className={cn("size-2 shrink-0 rounded-full", e.active ? "bg-status-active" : "bg-ink-muted")} />
            <span className="min-w-0 flex-1 wrap-anywhere">{e.name}<span className="sr-only">, {e.active ? "running" : "ended"}</span></span>
            <ChevronRight className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
