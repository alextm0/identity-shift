import { format } from "date-fns";
import { AttachGoal } from "@/components/year/goal-select";
import { howOften, isAvoid } from "@/use-cases/commitments";
import type { GoalChoice } from "@/use-cases/year";
import type { SprintWithDetails } from "@/lib/types";

export const dateRange = (start: Date | string, end: Date | string, lastFormat = "MMMM d") =>
  `${format(new Date(start), "MMMM d")} to ${format(new Date(end), lastFormat)}`;

/** The promises of an experiment, and the yearly goal each group serves. A title that only repeats another one is left out. */
export function PromiseList({ sprint, choices = [], goals = choices }: {
  sprint: SprintWithDetails;
  /** The goals a group can be attached to. */
  choices?: GoalChoice[];
  /** Every goal there has been, so that one of an earlier year is still known. */
  goals?: GoalChoice[];
}) {
  return (
    <div className="divide-y divide-border">
      {sprint.goals.map((goal) => (
        <div key={goal.id} className="px-5 py-4">
          {goal.goalText !== sprint.name && !goals.some((c) => c.id === goal.goalId && c.text === goal.goalText) && <h3 className="diri-caption mb-2 text-ink-muted">{goal.goalText}</h3>}
          <ul className="space-y-2">
            {goal.promises.map((promise) => (
              <li key={promise.id} className="diri-body flex items-baseline justify-between gap-4">
                <span className="min-w-0 wrap-anywhere text-ink">
                  {promise.text}
                  {promise.cue && <span className="diri-caption block text-ink-secondary">{promise.cue}</span>}
                </span>
                <span className="shrink-0 tabular-nums text-ink-secondary">{isAvoid(promise) && "Avoid. "}{howOften(promise)}</span>
              </li>
            ))}
          </ul>
          {choices.length > 0 && (
            <div className="mt-4 space-y-1.5">
              <p aria-hidden className="diri-caption text-ink-secondary">For this yearly goal</p>
              <AttachGoal
                sprintGoalId={goal.id}
                goalId={goal.goalId}
                choices={[...choices, ...goals.filter((c) => c.id === goal.goalId && !choices.some((other) => other.id === c.id))]}
                label={`Yearly goal for ${goal.promises.map((p) => p.text).join(", ") || goal.goalText}`}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
