import { Fragment } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { Pencil } from "lucide-react";
import { Learned } from "@/components/experiment/learned";
import { Question } from "@/components/experiment/question";
import { Page, PageHeader } from "@/components/layout/page";
import { changeText } from "@/components/reviews/change-text";
import { CloseSprintButton } from "@/components/sprints/close-sprint-button";
import { DeleteSprintButton } from "@/components/sprints/delete-sprint-button";
import { SprintForm } from "@/components/sprints/sprint-form";
import { dateRange } from "@/components/sprints/date-range";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { AttachGoal } from "@/components/year/goal-select";
import { formatDay } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import { getExperiment } from "@/queries/experiment";
import { getMyGoalChoices } from "@/queries/year";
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

const shift = (key: string, days: number) => new Date(Date.parse(`${key}T10:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Every day of the experiment as a mark: a row for each week, Monday first. */
function Days({ promise, total }: { promise: ExperimentPromise; total?: string }) {
  const first = promise.days[0].key;
  const offset = (new Date(`${first}T10:00:00Z`).getUTCDay() + 6) % 7;
  const cells = [...Array.from({ length: offset }, () => null), ...promise.days];
  const weeks = Array.from({ length: Math.ceil(cells.length / 7) }, (_, week) => ({
    monday: shift(first, week * 7 - offset),
    days: Array.from({ length: 7 }, (_, i) => cells[week * 7 + i] ?? null),
  }));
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
      <div role="img" aria-label={counted} className="mt-3 max-w-md">
        <div aria-hidden className="grid grid-cols-[3.25rem_repeat(7,minmax(0,1fr))] items-center gap-1.5">
          <span />
          {["M", "T", "W", "T", "F", "S", "S"].map((letter, i) => <span key={i} className="diri-micro text-center text-ink-muted">{letter}</span>)}
          {weeks.map((week) => (
            <Fragment key={week.monday}>
              <span className="diri-micro tabular-nums text-ink-muted">{formatDay(week.monday, "MMM d")}</span>
              {week.days.map((day, i) => day
                ? <span key={day.key} title={formatDay(day.key, "EEE, MMM d")} className={cn("h-6 rounded-[5px]", MARKS[day.state])} />
                : <span key={i} />)}
            </Fragment>
          ))}
        </div>
      </div>
    </li>
  );
}

export default async function ExperimentPage({ params }: { params: Promise<{ id: string }> }) {
  const [experiment, choices] = await Promise.all([getExperiment((await params).id), getMyGoalChoices()]);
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
        <div className="mb-4 flex items-center justify-between gap-3">
          <BackLink href="/dashboard/sprint" label="Experiment" />
          {sprint.active ? (
            <Button asChild variant="secondary" size="icon">
              <Link href={`/dashboard/sprint?edit=${sprint.id}`} aria-label={`Edit “${sprint.name}”`}><Pencil className="size-4" strokeWidth={1.75} aria-hidden /></Link>
            </Button>
          ) : <SprintForm sprintToEdit={sprint} iconOnly />}
        </div>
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
        {sprint.active && choices.length > 0 ? sprint.goals.map((group) => {
          const served = goals.find((goal) => goal.id === group.goalId);
          const names = group.promises.map((p) => p.text).join(", ") || group.goalText;
          return (
            <div key={group.id} className="space-y-1.5 border-t border-border pt-4">
              <p aria-hidden className="diri-caption wrap-anywhere text-ink-secondary">{sprint.goals.length > 1 ? `Yearly goal for ${names}` : "For this yearly goal"}</p>
              <AttachGoal
                sprintGoalId={group.id}
                goalId={group.goalId}
                choices={[...choices, ...(served && !choices.some((c) => c.id === served.id) ? [served] : [])]}
                label={`Yearly goal for ${names}`}
              />
              {served?.why && <p className="diri-caption wrap-anywhere text-ink-secondary">“{served.why}”</p>}
            </div>
          );
        }) : goals.map((goal) => (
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

      <div className="flex flex-wrap gap-2 border-t border-border pt-6">
        {sprint.active && <CloseSprintButton sprintId={sprint.id} />}
        <DeleteSprintButton sprintId={sprint.id} sprintName={sprint.name} ended={!sprint.active} />
      </div>
    </Page>
  );
}
