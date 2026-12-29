import Link from "next/link";
import { Plus } from "lucide-react";
import type { SprintWithDetails } from "@/lib/types";
import type { GoalChoice } from "@/use-cases/year";
import { SprintCard } from "@/components/sprints/sprint-card";
import { AreaTile } from "@/components/ui/area-tile";
import { Button } from "@/components/ui/button";

interface SprintHistoryProps {
  sprints: SprintWithDetails[];
  /** The goals of the year, which experiments can serve. */
  choices: GoalChoice[];
  /** Nothing is running, so the next one can start from a goal. */
  canStart: boolean;
  /** Percent of the decided days that were kept, by experiment. */
  kept?: Record<string, number | null>;
}

/** The goals of the year, one line each, then every experiment that is over, one line each. */
export function SprintHistory({ sprints, choices, canStart, kept = {} }: SprintHistoryProps) {
  const ended = sprints.filter((sprint) => !sprint.active);
  // A goal that goes on in the next year's plan is one goal here
  const words = (choice: GoalChoice) => choice.text.trim().toLowerCase();
  const goals = choices
    .filter((choice, i) => choices.findIndex((other) => words(other) === words(choice)) === i)
    .map((choice) => ({ ...choice, ids: new Set(choices.filter((other) => words(other) === words(choice)).map((other) => other.id)) }));
  const serves = (sprint: SprintWithDetails, ids: Set<string>) => sprint.goals.some((goal) => goal.goalId && ids.has(goal.goalId));

  return (
    <>
      {choices.length > 0 && (
        <section aria-labelledby="goals-title" className="flex flex-col gap-3">
          <h2 id="goals-title" className="diri-title text-ink">Your goals</h2>
          <ul className="diri-surface-2 divide-y divide-border rounded-2xl">
            {goals.map((choice) => {
              const tried = ended.filter((sprint) => serves(sprint, choice.ids)).length;
              const running = sprints.some((sprint) => sprint.active && serves(sprint, choice.ids));
              return (
                <li key={choice.id} className="flex items-center gap-3 px-4 py-3">
                  <AreaTile area={choice.category} />
                  <div className="min-w-0 flex-1">
                    <h3 className="diri-body wrap-anywhere text-ink">{choice.text}</h3>
                    {(running || tried > 0) && (
                      <p className="diri-caption tabular-nums text-ink-secondary">{running ? "Running now" : `${tried} ${tried === 1 ? "experiment" : "experiments"}`}</p>
                    )}
                  </div>
                  {canStart && (
                    <Button asChild variant="secondary" size="icon">
                      <Link href={`/dashboard/start?goal=${choice.id}`} aria-label={`Start an experiment for: ${choice.text}`}>
                        <Plus className="size-5" strokeWidth={1.75} aria-hidden />
                      </Link>
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {ended.length > 0 && (
        <section aria-labelledby="history-title" className="flex flex-col gap-3">
          <h2 id="history-title" className="diri-title text-ink">Earlier experiments</h2>
          <ul className="diri-surface-2 divide-y divide-border overflow-hidden rounded-2xl">
            {ended.map((sprint) => <SprintCard key={sprint.id} sprint={sprint} kept={kept[sprint.id]} />)}
          </ul>
        </section>
      )}
    </>
  );
}
