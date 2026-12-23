import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import type { YearData } from "@/queries/year";
import { cn } from "@/lib/utils";

const STATE = { done: "Done", started: "Started", open: "Not started" };

/** The three steps that carry someone from one year into the next. */
export function YearTurn({ turn }: { turn: NonNullable<YearData["turn"]> }) {
  const steps = [
    {
      label: `Review ${turn.reviewYear}`,
      state: turn.review,
      href: turn.review === "done" ? `/review/${turn.reviewYear}` : "/review",
    },
    {
      label: `Plan ${turn.planningYear}`,
      state: turn.plan,
      href: turn.plan === "done" ? "/dashboard/planning/view" : "/dashboard/planning",
    },
    {
      label: {
        running: `Attach your experiment to a ${turn.planningYear} goal`,
        over: "Decide about your last experiment",
        none: `Start an experiment for a ${turn.planningYear} goal`,
      }[turn.experiment],
      state: turn.attached ? "done" as const : "open" as const,
      href: turn.experiment === "none" ? "/dashboard/start" : "/dashboard/sprint",
    },
  ];
  const next = steps.findIndex((s) => s.state !== "done");
  if (steps.every((s) => s.state === "done")) return null;

  return (
    <section aria-labelledby="turn-title" className="space-y-3">
      <h2 id="turn-title" className="diri-title text-ink">From {turn.reviewYear} to {turn.planningYear}</h2>
      <ol className="diri-surface-2 divide-y divide-border overflow-clip rounded-2xl">
        {steps.map((step, i) => (
          <li key={step.href}>
            <Link href={step.href} className="diri-focus flex min-h-13 items-center gap-3 rounded-2xl px-4 py-2.5 transition-colors duration-140 hover:bg-fill-hover">
              <span
                aria-hidden
                className={cn(
                  "diri-caption flex size-6 shrink-0 items-center justify-center rounded-full tabular-nums",
                  step.state === "done" ? "bg-status-active text-status-active-fg" : i === next ? "bg-primary text-primary-foreground" : "bg-fill-active text-ink"
                )}
              >
                {step.state === "done" ? <Check className="size-3.5" strokeWidth={2.5} /> : i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="diri-body block text-ink">{step.label}</span>
                <span className="diri-caption block text-ink-secondary">{STATE[step.state]}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
