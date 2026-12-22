import { format } from "date-fns";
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

/** The promises of an experiment under the goal they serve. A goal that only repeats the name is left out. */
export function PromiseList({ sprint }: { sprint: SprintWithDetails }) {
  return (
    <div className="divide-y divide-border">
      {sprint.goals.map((goal) => (
        <div key={goal.id} className="px-5 py-4">
          {goal.goalText !== sprint.name && <h3 className="diri-caption mb-2 text-ink-muted">{goal.goalText}</h3>}
          <ul className="space-y-2">
            {goal.promises.map((promise) => (
              <li key={promise.id} className="diri-body flex items-baseline justify-between gap-4">
                <span className="min-w-0 wrap-anywhere text-ink">{promise.text}</span>
                <span className="shrink-0 tabular-nums text-ink-secondary">{howOften(promise)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
