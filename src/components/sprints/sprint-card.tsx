import Link from "next/link";
import type { SprintWithDetails } from "@/lib/types";
import { DeleteSprintButton } from "./delete-sprint-button";
import { dateRange } from "./promise-list";
import { SprintForm } from "./sprint-form";

const DECISIONS: Record<string, string> = {
  persist: "You decided to persist.",
  pause: "You decided to pause.",
  pivot: "You decided to pivot.",
};

/** One experiment that is over: what was promised, what was decided, what was learned. */
export function SprintCard({ sprint }: { sprint: SprintWithDetails }) {
  const promises = sprint.goals.flatMap((goal) => goal.promises).filter((p) => p.text !== sprint.name);
  const decision = sprint.decision && DECISIONS[sprint.decision];

  return (
    <li className="px-5 py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="diri-subtitle wrap-anywhere text-ink">
            <Link href={`/dashboard/sprint/${sprint.id}`} className="underline underline-offset-4 decoration-border hover:decoration-current">{sprint.name}</Link>
          </h3>
          <p className="diri-caption mt-0.5 tabular-nums text-ink-secondary">
            {dateRange(sprint.startDate, sprint.endDate, "MMMM d, yyyy")}. {decision ?? "Ended."}
          </p>
        </div>
        <div className="-mt-1 -mr-2 flex shrink-0">
          <SprintForm sprintToEdit={sprint} iconOnly />
          <DeleteSprintButton sprintId={sprint.id} sprintName={sprint.name} ended />
        </div>
      </div>
      {promises.length > 0 && (
        <ul className="diri-body mt-2 space-y-1 text-ink-secondary">
          {promises.map((p) => (
            <li key={p.id} className="wrap-anywhere">{p.text}</li>
          ))}
        </ul>
      )}
      {sprint.decisionNote && (
        <p className="diri-body mt-2 wrap-anywhere text-ink">
          <span className="text-ink-muted">Learned: </span>
          {sprint.decisionNote}
        </p>
      )}
    </li>
  );
}
