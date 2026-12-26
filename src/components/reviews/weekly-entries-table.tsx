"use client";

import type { DayRange } from "@/lib/user-settings";
import { isDayOff } from "@/use-cases/days-off";
import Link from "next/link";
import { addDays, format, startOfDay, startOfWeek } from "date-fns";
import { usePersonNow } from "@/components/layout/person-now";
import { FluidHoverItem, FluidHoverList } from "@/components/motion/fluid-hover-list";
import { getTotalUnits } from "@/lib/type-helpers";
import type { DailyLog } from "@/lib/types";

interface WeeklyEntriesTableProps {
  weeklyLogs: DailyLog[];
  /** How many promises were kept on a day, YYYY-MM-DD. */
  keptOn: (day: string) => number;
  daysOff?: DayRange[];
}

const key = (date: Date | string) => format(new Date(date), "yyyy-MM-dd");

/** Every day of this week so far. A row opens that day's log. */
export function WeeklyEntriesTable({ weeklyLogs, keptOn, daysOff }: WeeklyEntriesTableProps) {
  const logsByDate = new Map(weeklyLogs.map((log) => [key(log.date), log]));
  const today = usePersonNow();
  const monday = startOfDay(startOfWeek(today, { weekStartsOn: 1 }));
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i)).filter((date) => date <= today);

  return (
    <FluidHoverList pillRadius={8} className="diri-surface-2 rounded-2xl p-1.5">
      <ul>
        {days.map((date) => {
          const dateKey = key(date);
          const log = logsByDate.get(dateKey);
          const completed = keptOn(dateKey);
          const kept = completed || (log ? getTotalUnits(log) : 0);
          const proof = log?.proof || log?.win;

          return (
            <li key={dateKey}>
              <FluidHoverItem
                as={Link}
                href={`/dashboard/daily?date=${dateKey}&from=week`}
                className="diri-focus flex items-center justify-between gap-4 rounded-lg px-2.5 py-2.5"
              >
                <span className="min-w-0">
                  <span className="diri-body block text-ink">
                    {format(date, "EEEE, MMM d")}
                    {dateKey === key(today) && <span className="text-ink-secondary"> (today)</span>}
                  </span>
                  <span className="diri-caption block tabular-nums text-ink-secondary">
                    {log
                      ? [
                          `${kept} kept`,
                          `energy ${log.energy === null ? "not set" : `${log.energy} of 5`}`,
                          log.mainFocusCompleted && "main focus done",
                        ].filter(Boolean).join(", ")
                      : isDayOff(daysOff, dateKey) ? "Day off" : "Not logged"}
                  </span>
                  {proof && <span className="diri-caption block truncate text-ink-secondary">{proof}</span>}
                </span>
                <span className="diri-body shrink-0 text-ink-secondary">{log ? "Edit" : "Add"}</span>
              </FluidHoverItem>
            </li>
          );
        })}
      </ul>
    </FluidHoverList>
  );
}
