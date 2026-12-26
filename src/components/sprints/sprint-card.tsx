import Link from "next/link";
import { format } from "date-fns";
import { ChevronRight, Pause, Repeat2, Shuffle, type LucideIcon } from "lucide-react";
import type { SprintWithDetails } from "@/lib/types";

const DECISIONS: Record<string, { word: string; icon: LucideIcon }> = {
  persist: { word: "Persist", icon: Repeat2 },
  pause: { word: "Pause", icon: Pause },
  pivot: { word: "Pivot", icon: Shuffle },
};

/** A six-sided badge, pointing up. */
const BADGE = "polygon(50% 0, 93.3% 25%, 93.3% 75%, 50% 100%, 6.7% 75%, 6.7% 25%)";

/** One experiment that is over, on one row. Editing and deleting it are on its own page. */
export function SprintCard({ sprint, kept = null }: { sprint: SprintWithDetails; kept?: number | null }) {
  const decision = sprint.decision ? DECISIONS[sprint.decision] : undefined;
  const Mark = decision?.icon ?? Pause;

  return (
    <li>
      <Link
        href={`/dashboard/sprint/${sprint.id}`}
        className="flex items-center gap-3 px-4 py-3 transition-colors duration-140 hover:bg-fill-hover focus-visible:rounded-2xl focus-visible:-outline-offset-2"
      >
        <span style={{ clipPath: BADGE }} className="flex h-13 w-12 shrink-0 items-center justify-center bg-primary text-primary-foreground">
          {kept === null
            ? <Mark className="size-5" strokeWidth={2} aria-hidden />
            : <span className="diri-caption font-medium tabular-nums">{kept}%<span className="sr-only"> kept</span></span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="diri-body line-clamp-2 wrap-anywhere text-ink">{sprint.name}</span>
          <span className="diri-caption flex flex-wrap items-center gap-x-2 tabular-nums text-ink-secondary">
            {format(new Date(sprint.startDate), "MMM d")} to {format(new Date(sprint.endDate), "MMM d, yyyy")}
            {decision && kept !== null && <span className="inline-flex items-center gap-1"><Mark className="size-3.5" strokeWidth={1.75} aria-hidden />{decision.word}</span>}
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden />
      </Link>
    </li>
  );
}
