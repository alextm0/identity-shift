import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { ArrowLeft } from "lucide-react";
import { Learned } from "@/components/experiment/learned";
import { Question } from "@/components/experiment/question";
import { Page, PageHeader } from "@/components/layout/page";
import { changeText } from "@/components/reviews/change-text";
import { CloseSprintButton } from "@/components/sprints/close-sprint-button";
import { dateRange } from "@/components/sprints/promise-list";
import { Button } from "@/components/ui/button";
import { formatDay } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import { getExperiment } from "@/queries/experiment";
import type { ExperimentDayState, ExperimentPromise } from "@/use-cases/experiment-record";

export const metadata: Metadata = { title: "Experiment", robots: { index: false, follow: false } };

const MARKS: Record<ExperimentDayState, string> = {
  kept: "bg-hue",
  missed: "border border-ink-muted",
  unknown: "border border-dashed border-ink-muted/60",
  open: "bg-fill-active",
  skipped: "border border-ink-muted/40 bg-fill-hover",
  off: "bg-fill-hover/50",
  ahead: "bg-fill-hover",
};

const DECISIONS: Record<string, string> = { persist: "You decided to persist.", pause: "You decided to pause.", pivot: "You decided to pivot." };

/** Every day of the experiment as a square: a column for each week, Monday on top. */
function Days({ promise, total }: { promise: ExperimentPromise; total?: string }) {
  const offset = (new Date(`${promise.days[0].key}T10:00:00Z`).getUTCDay() + 6) % 7;
  const counted = promise.weekly
    ? `Kept ${promise.kept} ${promise.kept === 1 ? "time" : "times"}. Planned: ${promise.weeklyTarget} a week.`
    : promise.due === 0 ? "No day is decided yet."
      : `${promise.avoid ? "Clean" : "Kept"} on ${promise.kept} of ${promise.due} ${promise.due === 1 ? "day" : "days"}.`;
  return (
    <li data-hue={promise.color} className="px-5 py-4">
      <p className="diri-body wrap-anywhere text-ink">{promise.text}</p>
      <p className="diri-caption tabular-nums text-ink-secondary">
        {counted}{!promise.weekly && promise.unknown > 0 && ` ${promise.unknown} not logged.`}{total && ` ${total} in all.`}{promise.archivedOn && ` Archived ${formatDay(promise.archivedOn, "MMMM d")}.`}
      </p>
      <div role="img" aria-label={counted} className="mt-3 flex gap-2 overflow-x-auto pb-1">
        <div aria-hidden className="grid grid-rows-7 gap-1.5">
          {["M", "T", "W", "T", "F", "S", "S"].map((letter, i) => <span key={i} className="diri-micro flex h-5 items-center text-ink-muted">{letter}</span>)}
        </div>
        <div className="grid w-fit grid-flow-col grid-rows-7 gap-1.5">
          {Array.from({ length: offset }, (_, i) => <span key={i} className="size-5" />)}
          {promise.days.map((day) => (
            <span key={day.key} title={formatDay(day.key, "EEE, MMM d")} className={cn("size-5 rounded-[5px]", MARKS[day.state])} />
          ))}
        </div>
      </div>
    </li>
  );
}

export default async function ExperimentPage({ params }: { params: Promise<{ id: string }> }) {
  const experiment = await getExperiment((await params).id);
  if (!experiment) notFound();
  const { sprint, record, question, goals, changes, kept, totals } = experiment;
  const stands = !sprint.active
    ? `Ended. ${(sprint.decision && DECISIONS[sprint.decision]) ?? ""}`
    : record.day === 0 ? "Not started yet."
      : record.day >= record.length && experiment.today > record.last ? "It is over and waits for your decision."
        : `Day ${record.day} of ${record.length}.`;

  // Left open when the experiment was ended: listed, because that day can fall after its last one
  const skipped = sprint.goals.flatMap((goal) => goal.promises).filter((p) => p.skippedOn);

  return (
    <Page>
      <div>
        <Button asChild variant="ghost" className="-ml-3">
          <Link href="/dashboard/sprint"><ArrowLeft className="size-4" aria-hidden /> Experiments</Link>
        </Button>
        <PageHeader
          title={<span className="wrap-anywhere">{sprint.name}</span>}
          description={<span className="tabular-nums">{dateRange(sprint.startDate, sprint.endDate, "MMMM d, yyyy")}. {stands}</span>}
        />
      </div>

      <section aria-labelledby="question-title" className="diri-surface-2 space-y-4 rounded-2xl p-5">
        <div className="space-y-1">
          <h2 id="question-title" className="diri-caption text-ink-secondary">What you want to find out</h2>
          <Question sprintId={sprint.id} initial={question} />
        </div>
        {goals.map((goal) => (
          <div key={goal.id} className="border-t border-border pt-4">
            <p className="diri-caption text-ink-secondary">For your goal in {goal.year}</p>
            <p className="diri-body wrap-anywhere text-ink">{goal.text}</p>
            {goal.why && <p className="diri-caption mt-1 wrap-anywhere text-ink-secondary">“{goal.why}”</p>}
          </div>
        ))}
      </section>

      {!sprint.active && (
        <section aria-labelledby="learned-title" className="diri-surface-2 rounded-2xl p-5">
          <h2 id="learned-title" className="diri-caption text-ink-secondary">What you learned</h2>
          <Learned sprintId={sprint.id} initial={sprint.decisionNote ?? ""} />
        </section>
      )}

      {sprint.betDays != null && (
        <section aria-labelledby="bet-title" className="diri-surface-2 rounded-2xl p-5">
          <h2 id="bet-title" className="diri-caption text-ink-secondary">Your bet</h2>
          <p className="diri-title tabular-nums text-ink">
            You bet {sprint.betDays} {sprint.betDays === 1 ? "day" : "days"}. {sprint.active ? `So far ${kept}.` : `You kept it on ${kept}.`}
          </p>
        </section>
      )}

      <section aria-labelledby="going-title" className="space-y-3">
        <h2 id="going-title" className="diri-title text-ink">{sprint.active ? "How it is going" : "How it went"}</h2>
        <ul className="diri-surface-2 divide-y divide-border rounded-2xl">
          {record.promises.map((promise) => <Days key={promise.id} promise={promise} total={totals[promise.id]} />)}
        </ul>
        {skipped.length > 0 && (
          <p className="diri-body wrap-anywhere text-ink-secondary">
            Skipped on {formatDay(skipped[0].skippedOn!, "MMMM d")}, when you ended it: {skipped.map((p) => p.text).join(", ")}. Not counted against you.
          </p>
        )}
        <p className="diri-caption flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-secondary">
          {([["bg-ink-secondary", "Kept"], [MARKS.missed, "Missed"], [MARKS.unknown, "Missed, not logged"], [MARKS.ahead, "Ahead"], ...(record.promises.some((p) => p.days.some((d) => d.state === "skipped")) ? [[MARKS.skipped, "Skipped"] as const] : [])] as const).map(([mark, label]) => (
            <span key={label} className="inline-flex items-center gap-1.5"><span aria-hidden className={cn("size-3 rounded-[3px]", mark)} />{label}</span>
          ))}
        </p>
      </section>

      <section aria-labelledby="changed-title" className="space-y-3">
        <h2 id="changed-title" className="diri-title text-ink">What you changed</h2>
        {changes.length === 0 ? (
          <p className="diri-body text-ink-secondary">The one change you choose in each Sunday review shows here.</p>
        ) : (
          <ul className="diri-surface-2 divide-y divide-border rounded-2xl">
            {changes.map((review) => (
              <li key={review.id} className="flex items-baseline justify-between gap-4 px-5 py-3.5">
                <p className="diri-body min-w-0 wrap-anywhere text-ink">{changeText(review)}</p>
                <p className="diri-caption shrink-0 tabular-nums text-ink-secondary">{format(new Date(`${review.week}T10:00:00Z`), "MMM d")}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {sprint.active && <CloseSprintButton sprintId={sprint.id} />}
    </Page>
  );
}
