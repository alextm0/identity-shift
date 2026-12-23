import { cn } from "@/lib/utils";
import { feelingGroup, type FeelingGroup } from "@/use-cases/import/feelings";

/** Energy goes up, pleasantness goes right. */
const SPOTS: FeelingGroup[] = ["high-unpleasant", "high-pleasant", "low-unpleasant", "low-pleasant"];

/** Four squares, like the map of feelings: the filled ones say where the words belong. */
export function FeelingMark({ words, groups, className }: { words?: string[]; groups?: FeelingGroup[]; className?: string }) {
  const filled = new Set(groups ?? (words ?? []).map(feelingGroup));
  return (
    <span aria-hidden className={cn("grid size-3 shrink-0 grid-cols-2 gap-px", className)}>
      {SPOTS.map((spot) => (
        <span key={spot} className={cn("rounded-[2px]", filled.has(spot) ? "bg-ink" : "bg-ink-muted/35")} />
      ))}
    </span>
  );
}
