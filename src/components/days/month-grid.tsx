"use client";

import { useState } from "react";
import { formatDay } from "@/lib/date-utils";
import type { Period } from "@/use-cases/period";
import { DaySheet, dayState, RecordRing } from "./day-sheet";
import { PromiseChip } from "./promise-chip";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** One month as a calendar of rings, and how far each promise came in it. */
export function MonthGrid({ month, today }: { month: Period; today: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const known = month.days.flatMap(({ record }) => record ?? []);
  const start = (new Date(`${month.from}T00:00:00`).getDay() + 6) % 7 + 1;

  return (
    <>
      <section aria-label="Day by day" className="diri-surface-2 rounded-2xl p-3 md:p-4">
        <div aria-hidden className="diri-micro grid grid-cols-7 text-center text-ink-secondary">
          {WEEKDAYS.map((day) => <span key={day}>{day}</span>)}
        </div>
        <ol className="mt-1.5 grid grid-cols-7">
          {month.days.map(({ key, record }, index) => (
            <li key={key} style={index === 0 ? { gridColumnStart: start } : undefined} className="flex justify-center">
              {record ? (
                <button
                  type="button"
                  aria-label={`${formatDay(key, "EEEE, MMMM d")}: ${dayState(record)}`}
                  aria-current={key === today ? "date" : undefined}
                  onClick={() => setOpen(key)}
                  className="diri-focus group flex h-12 w-full items-center justify-center rounded-xl"
                >
                  <RecordRing day={record} isToday={key === today} className="size-9.5" />
                </button>
              ) : (
                <span className="diri-body flex h-12 items-center justify-center tabular-nums text-ink-muted">{formatDay(key, "d")}</span>
              )}
            </li>
          ))}
        </ol>
      </section>

      {month.promises.length > 0 && (
        <section aria-labelledby="month-promises" className="flex flex-col gap-3">
          <h2 id="month-promises" className="diri-title text-ink">Promises</h2>
          <ul className="diri-surface-2 flex flex-col gap-4 rounded-2xl p-4">
            {month.promises.map(({ id, text, color, icon, kept, target, percent }) => (
              <li key={id} data-hue={color} className="flex items-center gap-3">
                <PromiseChip color={color} icon={icon} size="md" />
                <div className="min-w-0 flex-1 flex flex-col gap-1.5">
                  <p className="diri-body flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-ink">{text}</span>
                    <span className="shrink-0 tabular-nums text-ink-secondary"><span className="sr-only">kept </span>{kept}{target > 0 && <span className="text-ink-muted">/{target}</span>}</span>
                  </p>
                  <span aria-hidden className="block h-2 overflow-hidden rounded-full bg-fill-active">
                    <span className="block h-full rounded-full bg-hue" style={{ width: `${Math.min(100, percent ?? 0)}%` }} />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <DaySheet days={known} open={open} onOpen={setOpen} today={today} from="month" />
    </>
  );
}
