import Link from "next/link";
import { format } from "date-fns";
import { Pause, Repeat2, Shuffle, type LucideIcon } from "lucide-react";
import { PromiseIcon } from "@/components/today/promise-icon";
import { promiseLook } from "@/lib/promise-look";
import type { SprintWithDetails } from "@/lib/types";
import { DeleteSprintButton } from "./delete-sprint-button";
import { SprintForm } from "./sprint-form";

const DECISIONS: Record<string, { word: string; icon: LucideIcon }> = {
  persist: { word: "Persist", icon: Repeat2 },
  pause: { word: "Pause", icon: Pause },
  pivot: { word: "Pivot", icon: Shuffle },
};

/** A six-sided badge, pointing up. */
const BADGE = "polygon(50% 0, 93.3% 25%, 93.3% 75%, 50% 100%, 6.7% 75%, 6.7% 25%)";

/** One experiment that is over: how much was kept, what was decided, what was learned. */
export function SprintCard({ sprint, kept = null }: { sprint: SprintWithDetails; kept?: number | null }) {
  const promises = sprint.goals.flatMap((goal) => goal.promises).filter((p) => p.text !== sprint.name);
  const decision = sprint.decision ? DECISIONS[sprint.decision] : undefined;
  const Mark = decision?.icon ?? Pause;

  return (
    <li className="flex items-start gap-3 px-4 py-4">
      <span style={{ clipPath: BADGE }} className="flex h-13 w-12 shrink-0 items-center justify-center bg-primary text-primary-foreground">
        {kept === null
          ? <Mark className="size-5" strokeWidth={2} aria-hidden />
          : <span className="diri-caption font-medium tabular-nums">{kept}%<span className="sr-only"> kept</span></span>}
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="diri-subtitle wrap-anywhere text-ink">
          <Link href={`/dashboard/sprint/${sprint.id}`} className="underline underline-offset-4 decoration-border hover:decoration-current">{sprint.name}</Link>
        </h3>
        <p className="diri-caption mt-0.5 tabular-nums text-ink-secondary">
          {format(new Date(sprint.startDate), "MMM d")} to {format(new Date(sprint.endDate), "MMM d, yyyy")}. {decision?.word ?? "Ended"}.
        </p>
        {promises.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {promises.map((p, index) => {
              const look = promiseLook(p, index);
              return (
                <li key={p.id} data-hue={look.color}>
                  <span role="img" aria-label={p.text} title={p.text} className="flex size-7 items-center justify-center rounded-lg bg-hue/18 text-hue">
                    <PromiseIcon name={look.icon} className="size-4" />
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {sprint.decisionNote && (
          <p className="diri-caption mt-2 line-clamp-2 wrap-anywhere text-ink">
            <span className="text-ink-muted">Learned: </span>
            {sprint.decisionNote}
          </p>
        )}
      </div>
      <div className="-mt-1 -mr-2 flex shrink-0 flex-col sm:flex-row">
        <SprintForm sprintToEdit={sprint} iconOnly />
        <DeleteSprintButton sprintId={sprint.id} sprintName={sprint.name} ended />
      </div>
    </li>
  );
}
