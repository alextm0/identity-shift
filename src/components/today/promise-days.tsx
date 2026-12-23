import { format } from "date-fns";
import type { PromiseDay } from "@/use-cases/promise-days";
import type { PromiseWeekBar } from "@/use-cases/today";
import { cn } from "@/lib/utils";

type States = Record<PromiseDay["state"], string>;

/** Drawn in the colour of the promise, from the nearest data-hue. */
const ON_SURFACE: States = {
  kept: "bg-hue",
  missed: "border border-ink-muted",
  unknown: "border border-dashed border-ink-muted/60",
  today: "border-2 border-ink",
  off: "bg-fill-active",
  future: "bg-fill-hover",
};
/** The card itself has the colour of the promise, so the marks are white. */
const ON_FILL: States = {
  kept: "bg-white",
  missed: "border border-white/75",
  unknown: "border border-dashed border-white/45",
  today: "border-2 border-white",
  off: "bg-white/25",
  future: "bg-white/15",
};

interface PromiseDaysProps {
  label: string;
  days: PromiseDay[];
  filled?: boolean;
}

const summary = (label: string, days: PromiseDay[]) => {
  const kept = days.filter((d) => d.state === "kept").length;
  const missed = days.filter((d) => d.state === "missed").length;
  const unknown = days.filter((d) => d.state === "unknown").length;
  return `${label}: ${kept} ${kept === 1 ? "day" : "days"} kept, ${missed + unknown} missed${unknown ? `, ${unknown} of them not logged` : ""}`;
};

/** One square per day, oldest first: filled when the promise was kept, an outline when it was missed. */
export function PromiseDays({ label, days, filled }: PromiseDaysProps) {
  const looks = filled ? ON_FILL : ON_SURFACE;
  return (
    <div role="img" aria-label={summary(label, days)} className="grid grid-cols-14 gap-1 sm:grid-cols-28">
      {days.map((day) => (
        <span key={day.key} title={day.key} className={cn("aspect-square rounded-[4px] transition-colors duration-180", looks[day.state])} />
      ))}
    </div>
  );
}

/** Monday to Sunday, one circle per day. */
export function PromiseWeek({ label, days, filled }: PromiseDaysProps) {
  const looks = filled ? ON_FILL : ON_SURFACE;
  return (
    <div role="img" aria-label={`This week, ${summary(label, days)}`} className="grid grid-cols-7">
      {days.map((day) => (
        <span key={day.key} className="flex flex-col items-center gap-1.5">
          <span className={cn("diri-micro", filled ? "text-white" : "text-ink-secondary")}>
            {format(new Date(`${day.key}T00:00:00`), "EEEEE")}
          </span>
          <span className={cn("size-6 rounded-full transition-colors duration-180", looks[day.state])} />
        </span>
      ))}
    </div>
  );
}

/** One bar per week, as high as the share that was kept. */
export function PromiseWeeks({ label, weeks, filled }: { label: string; weeks: PromiseWeekBar[]; filled?: boolean }) {
  const spoken = weeks.map((w) => `${w.kept} of ${w.target}`).join(", ");
  return (
    <div role="img" aria-label={`${label}, week by week: ${spoken}`} className="flex gap-2">
      {weeks.map((week) => (
        <span key={week.key} className="flex max-w-12 min-w-0 flex-1 flex-col items-center gap-1">
          <span className={cn("flex h-12 w-full items-end overflow-hidden rounded-md", filled ? "bg-white/20" : "bg-fill-active")}>
            <span
              className={cn("w-full rounded-md transition-[height] duration-280 ease-diri", filled ? "bg-white" : "bg-hue")}
              style={{ height: `${week.target > 0 ? Math.min(100, (week.kept / week.target) * 100) : 0}%` }}
            />
          </span>
          <span className={cn("diri-micro tabular-nums", filled ? "text-white" : week.isCurrent ? "text-ink" : "text-ink-secondary")}>
            {week.kept}/{week.target}
          </span>
        </span>
      ))}
    </div>
  );
}
