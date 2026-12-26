import Link from "next/link";
import { Plus } from "lucide-react";
import type { SprintWithDetails } from "@/lib/types";
import type { GoalChoice } from "@/use-cases/year";
import { SprintCard } from "@/components/sprints/sprint-card";
import { Button } from "@/components/ui/button";

interface SprintHistoryProps {
  sprints: SprintWithDetails[];
  /** The goals of the year, which experiments can serve. */
  choices: GoalChoice[];
  /** Every goal there has been. */
  goals: GoalChoice[];
  /** Nothing is running, so the next one can start from a goal. */
  canStart: boolean;
  /** Percent of the decided days that were kept, by experiment. */
  kept?: Record<string, number | null>;
}

const Cards = ({ sprints, kept }: { sprints: SprintWithDetails[]; kept: Record<string, number | null> }) => (
  <ul className="diri-surface-2 divide-y divide-border rounded-2xl">
    {sprints.map((sprint) => <SprintCard key={sprint.id} sprint={sprint} kept={kept[sprint.id]} />)}
  </ul>
);

/** The goals of the year with the experiments that were run for them, then those of earlier years, then the rest. */
export function SprintHistory({ sprints, choices, goals, canStart, kept = {} }: SprintHistoryProps) {
  const ended = sprints.filter((sprint) => !sprint.active);
  const serves = (sprint: SprintWithDetails, goalId: string) => sprint.goals.some((goal) => goal.goalId === goalId);
  const earlier = goals.filter((goal) => !choices.some((choice) => choice.id === goal.id) && ended.some((sprint) => serves(sprint, goal.id)));
  const rest = ended.filter((sprint) => !goals.some((goal) => serves(sprint, goal.id)));

  const goalBlock = (choice: GoalChoice, current: boolean) => {
    const tried = ended.filter((sprint) => serves(sprint, choice.id));
    const running = sprints.some((sprint) => sprint.active && serves(sprint, choice.id));
    return (
      <div key={choice.id} className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="diri-subtitle wrap-anywhere text-ink">{choice.text}</h3>
            <p className="diri-caption text-ink-secondary">
              {choice.year}. {running ? "An experiment is running for it." : tried.length === 0 ? "Nothing tried yet." : `Tried ${tried.length} ${tried.length === 1 ? "experiment" : "experiments"}.`}
            </p>
          </div>
          {current && canStart && (
            <Button asChild variant="outline" className="shrink-0">
              <Link href={`/dashboard/start?goal=${choice.id}`} aria-label={`Start an experiment for: ${choice.text}`}>
                <Plus className="size-4" aria-hidden /> Try
              </Link>
            </Button>
          )}
        </div>
        {tried.length > 0 && <Cards sprints={tried} kept={kept} />}
      </div>
    );
  };

  return (
    <>
      {choices.length > 0 && (
        <section aria-labelledby="goals-title" className="space-y-6">
          <h2 id="goals-title" className="diri-title text-ink">Your goals for the year</h2>
          {choices.map((choice) => goalBlock(choice, true))}
        </section>
      )}
      {earlier.length > 0 && (
        <section aria-labelledby="earlier-goals-title" className="space-y-6">
          <h2 id="earlier-goals-title" className="diri-title text-ink">Goals of earlier years</h2>
          {earlier.map((goal) => goalBlock(goal, false))}
        </section>
      )}
      {rest.length > 0 && (
        <section aria-labelledby="history-title" className="space-y-3">
          <h2 id="history-title" className="diri-title text-ink">{choices.length + earlier.length > 0 ? "Other experiments" : "Earlier experiments"}</h2>
          <Cards sprints={rest} kept={kept} />
        </section>
      )}
    </>
  );
}
