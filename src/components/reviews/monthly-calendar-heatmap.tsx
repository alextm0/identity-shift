"use client";

import { format, getDay } from "date-fns";
import { Check } from "lucide-react";
import { usePersonNow } from "@/components/layout/person-now";
import { dayKey } from "@/lib/date-utils";
import type { CalendarDayData } from "@/use-cases/monthly-summary";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Darker means more of the day was kept. */
const SHADES = [
  { from: 0.7, label: "70% or more", className: "bg-status-active/38" },
  { from: 0.5, label: "50 to 69%", className: "bg-status-active/24" },
  { from: 0, label: "Under 50%", className: "bg-status-active/12" },
];

interface MonthlyCalendarHeatmapProps {
  calendarData: CalendarDayData[];
  experimentStart: Date;
  experimentEnd: Date;
}

export function MonthlyCalendarHeatmap({ calendarData, experimentStart, experimentEnd }: MonthlyCalendarHeatmapProps) {
  const today = format(usePersonNow(), "yyyy-MM-dd");
  const first = dayKey(experimentStart);
  const last = dayKey(experimentEnd);

  return (
    <section aria-labelledby="calendar-title" className="space-y-3">
      <h2 id="calendar-title" className="diri-title text-ink">Day by day</h2>
      <div className="space-y-1.5">
        <div aria-hidden className="diri-micro grid grid-cols-7 gap-1.5 text-center text-ink-secondary">
          {WEEKDAYS.map((day) => <span key={day}>{day}</span>)}
        </div>
        <ol className="grid grid-cols-7 gap-1.5">
          {calendarData.map((day, index) => {
            const date = format(day.date, "yyyy-MM-dd");
            const isToday = date === today;
            const expected = date >= first && date <= last && date <= today && !day.off;
            const planned = day.committed > 0;
            const state = day.hasLog
              ? planned ? `${day.kept} of ${day.committed} kept` : "logged"
              : expected ? "not logged" : day.off ? "day off" : "";

            return (
              <li
                key={date}
                aria-current={isToday ? "date" : undefined}
                style={index === 0 ? { gridColumnStart: ((getDay(day.date) + 6) % 7) + 1 } : undefined}
                className={cn(
                  "flex h-12 flex-col items-center justify-center rounded-lg border tabular-nums",
                  day.hasLog
                    ? cn("border-transparent text-ink", SHADES.find((s) => day.ratio >= s.from)?.className)
                    : expected ? "border-border text-ink-secondary" : "border-transparent text-ink-muted",
                  isToday && "border-dashed border-ink-muted text-ink"
                )}
              >
                <span className="sr-only">{format(day.date, "EEEE, MMMM d")}{state && `: ${state}`}</span>
                <span aria-hidden className="diri-body leading-5">{format(day.date, "d")}</span>
                {day.hasLog && (
                  <span aria-hidden className="diri-micro flex h-4 items-center">
                    {planned ? `${day.kept}/${day.committed}` : <Check className="size-3" strokeWidth={3} />}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      <div className="diri-caption flex flex-wrap items-center gap-x-4 gap-y-1.5 text-ink-secondary">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-3.5 rounded border border-border-strong" />
          Not logged
        </span>
        {[...SHADES].reverse().map((shade) => (
          <span key={shade.label} className="flex items-center gap-1.5">
            <span aria-hidden className={cn("size-3.5 rounded", shade.className)} />
            {shade.label}
          </span>
        ))}
      </div>
    </section>
  );
}
