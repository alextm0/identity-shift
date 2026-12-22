import type { PromiseDay } from "@/use-cases/promise-days";
import { cn } from "@/lib/utils";

const SQUARE: Record<PromiseDay["state"], string> = {
  kept: "bg-status-active",
  missed: "border border-ink-muted",
  today: "border-2 border-ink",
  off: "bg-fill-hover",
  future: "bg-fill-hover",
};

/** One square per day, oldest first: filled when the promise was kept, an outline when it was missed. */
export function PromiseDays({ label, days }: { label: string; days: PromiseDay[] }) {
  const kept = days.filter((d) => d.state === "kept").length;
  const missed = days.filter((d) => d.state === "missed").length;

  return (
    <div
      role="img"
      aria-label={`${label}: ${kept} ${kept === 1 ? "day" : "days"} kept, ${missed} missed`}
      className="grid grid-cols-14 gap-1 sm:grid-cols-28"
    >
      {days.map((day) => (
        <span key={day.key} title={day.key} className={cn("aspect-square rounded-[4px]", SQUARE[day.state])} />
      ))}
    </div>
  );
}
