import { format } from "date-fns";
import { AttachGoal } from "@/components/year/goal-select";
import type { GoalChoice } from "@/use-cases/year";
import type { SprintWithDetails } from "@/lib/types";

interface PromiseRhythm {
  type: string;
  scheduleDays?: number[] | null;
  weeklyTarget?: number | null;
}

export function howOften({ type, scheduleDays, weeklyTarget }: PromiseRhythm) {
  if (type === "weekly") return weeklyTarget === 1 ? "Once a week" : `${weeklyTarget ?? 3} times a week`;
  const days = scheduleDays?.length || 7;
  if (days === 7) return "Every day";
  return days === 1 ? "One day a week" : `${days} days a week`;
}

export const dateRange = (start: Date | string, end: Date | string, lastFormat = "MMMM d") =>
  `${format(new Date(start), "MMMM d")} to ${format(new Date(end), lastFormat)}`;

/** The promises of an experiment, and the yearly goal each group serves. A title that only repeats another one is left out. */
export function PromiseList({ sprint, choices = [] }: { sprint: SprintWithDetails; choices?: GoalChoice[] }) {
  return (
    <div className="divide-y divide-border">
      {sprint.goals.map((goal) => (
        <div key={goal.id} className="px-5 py-4">
          {goal.goalText !== sprint.name && !choices.some((c) => c.id === goal.goalId && c.text === goal.goalText) && <h3 className="diri-caption mb-2 text-ink-muted">{goal.goalText}</h3>}
          <ul className="space-y-2">
            {goal.promises.map((promise) => (
              <li key={promise.id} className="diri-body flex items-baseline justify-between gap-4">
                <span className="min-w-0 wrap-anywhere text-ink">{promise.text}</span>
                <span className="shrink-0 tabular-nums text-ink-secondary">{howOften(promise)}</span>
              </li>
            ))}
          </ul>
          {choices.length > 0 && (
            <div className="mt-4 space-y-1.5">
              <p aria-hidden className="diri-caption text-ink-secondary">For this yearly goal</p>
              <AttachGoal
                sprintGoalId={goal.id}
                goalId={goal.goalId}
                choices={choices}
                label={`Yearly goal for ${goal.promises.map((p) => p.text).join(", ") || goal.goalText}`}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
