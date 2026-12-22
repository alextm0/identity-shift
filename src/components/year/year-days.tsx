import { format } from "date-fns";
import type { YearDay } from "@/use-cases/year";
import { cn } from "@/lib/utils";
import { keptShade } from "./kept";

const LEGEND = [
  { label: "Not logged", className: "border border-ink-muted" },
  { label: "Under half kept", className: keptShade(0) },
  { label: "Half or more", className: keptShade(0.5) },
  { label: "70% or more", className: keptShade(1) },
];

function squareClass(day: YearDay) {
  if (day.state === "logged") return keptShade(day.ratio);
  if (day.state === "missed") return "border border-ink-muted";
  return "bg-fill-hover";
}

/** The whole year at a glance: twelve small months, one square per day. */
export function YearDays({ days, daysLogged, daysMissed }: { days: YearDay[]; daysLogged: number; daysMissed: number }) {
  const months = Array.from({ length: 12 }, (_, month) =>
    days.filter((d) => Number(d.key.slice(5, 7)) === month + 1)
  );

  return (
    <section aria-labelledby="days-title" className="space-y-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="days-title" className="diri-title text-ink">Day by day</h2>
        <p className="diri-caption tabular-nums text-ink-secondary">
          {daysLogged} logged, {daysMissed} not
        </p>
      </div>
      <ol className="diri-surface-2 grid grid-cols-3 gap-x-5 gap-y-4 rounded-2xl p-4 sm:grid-cols-4 lg:grid-cols-6">
        {months.map((month) => {
          const first = new Date(`${month[0].key}T00:00:00`);
          const logged = month.filter((d) => d.state === "logged").length;
          const missed = month.filter((d) => d.state === "missed").length;
          return (
            <li key={month[0].key} className="space-y-1.5">
              <p className="diri-micro text-ink-secondary">
                {format(first, "MMM")}
                <span className="sr-only">: {logged} days logged, {missed} not logged</span>
              </p>
              <div aria-hidden className="grid grid-cols-7 gap-[3px]">
                {month.map((day, i) => (
                  <span
                    key={day.key}
                    title={day.key}
                    style={i === 0 ? { gridColumnStart: ((first.getDay() + 6) % 7) + 1 } : undefined}
                    className={cn("aspect-square rounded-[3px]", squareClass(day))}
                  />
                ))}
              </div>
            </li>
          );
        })}
      </ol>
      <ul className="diri-caption flex flex-wrap items-center gap-x-4 gap-y-1.5 text-ink-secondary">
        {LEGEND.map(({ label, className }) => (
          <li key={label} className="flex items-center gap-1.5">
            <span aria-hidden className={cn("size-3 rounded-[3px]", className)} />
            {label}
          </li>
        ))}
      </ul>
    </section>
  );
}
