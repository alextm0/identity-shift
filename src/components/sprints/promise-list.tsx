import { format } from "date-fns";
import { ArchivedPromise } from "./archived-promise";
import { canBringBack, notArchived } from "@/use-cases/archive";
import { howOften, isAvoid } from "@/use-cases/commitments";
import type { GoalChoice } from "@/use-cases/year";
import type { SprintWithDetails } from "@/lib/types";

export const dateRange = (start: Date | string, end: Date | string, lastFormat = "MMMM d") =>
  `${format(new Date(start), "MMMM d")} to ${format(new Date(end), lastFormat)}`;

/** The promises of an experiment, how each is going, and the yearly goal each group serves. A title that only repeats another one is left out. */
export function PromiseList({ sprint, today, goals = [], progress = {} }: {
  sprint: SprintWithDetails;
  /** The person's own day, YYYY-MM-DD. */
  today: string;
  /** Every goal there has been, so that one of an earlier year is still known. */
  goals?: GoalChoice[];
  /** What was kept of each promise, in words, by its id. */
  progress?: Record<string, string>;
}) {
  const all = sprint.goals.flatMap((goal) => goal.promises);
  return (
    <div className="divide-y divide-border">
      {sprint.goals.map((goal) => {
        const served = goals.find((c) => c.id === goal.goalId);
        return (
          <div key={goal.id} className="px-5 py-4">
            {goal.goalText !== sprint.name && served?.text !== goal.goalText && <h3 className="diri-caption mb-2 text-ink-muted">{goal.goalText}</h3>}
            <ul className="space-y-3">
              {notArchived(goal.promises).map((promise) => (
                <li key={promise.id} className="diri-body flex items-baseline justify-between gap-4">
                  <span className="min-w-0 wrap-anywhere text-ink">
                    {promise.text}
                    {promise.cue && <span className="diri-caption block text-ink-secondary">{promise.cue}</span>}
                    {progress[promise.id] && <span className="diri-caption block tabular-nums text-ink-secondary">{progress[promise.id]}</span>}
                  </span>
                  <span className="shrink-0 tabular-nums text-ink-secondary">{isAvoid(promise) && "Avoid. "}{howOften(promise)}</span>
                </li>
              ))}
              {goal.promises.map((promise) => promise.archivedOn && (
                <ArchivedPromise key={promise.id} id={promise.id} text={promise.text} archivedOn={promise.archivedOn} canReturn={canBringBack(all, promise.archivedOn, today)} />
              ))}
            </ul>
            {served && <p className="diri-caption mt-3 wrap-anywhere text-ink-secondary">For your goal: {served.text}</p>}
          </div>
        );
      })}
    </div>
  );
}
