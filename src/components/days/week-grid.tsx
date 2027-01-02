"use client";

import { useState } from "react";
import { Check, Minus, Trophy, X } from "lucide-react";
import { useWidgets } from "@/components/look/look-provider";
import { formatDay } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import type { CellState, Period, PeriodPromise } from "@/use-cases/period";
import { DaySheet, dayState, RecordRing } from "./day-sheet";
import { EnergyBattery, ENERGY_WORDS } from "./energy-battery";
import { PromiseChip } from "./promise-chip";

const SPOKEN: Partial<Record<CellState, string>> = { kept: "kept", missed: "not kept", unknown: "not logged", open: "open", skipped: "skipped" };

/** On a phone the name stands above its days, which take the whole width. A wide screen has room for it beside them. */
const ROW = "grid grid-cols-7 items-center gap-x-1 md:grid-cols-[minmax(0,16rem)_repeat(7,minmax(0,1fr))] md:gap-x-2";

function Cell({ state, avoid }: { state: CellState; avoid: boolean }) {
  if (state === "kept") {
    return <span className="flex size-7 items-center justify-center rounded-full bg-hue-fill text-white"><Check className="size-4" strokeWidth={3} aria-hidden /></span>;
  }
  // Nobody said that something to avoid happened, so it gets no cross
  if (state === "missed" || (state === "unknown" && !avoid)) {
    return <span className="flex size-7 items-center justify-center rounded-full bg-fill-active text-ink-muted"><X className="size-3.5" strokeWidth={2.5} aria-hidden /></span>;
  }
  if (state === "skipped" || state === "unknown") {
    return <span className="flex size-7 items-center justify-center text-ink-muted"><Minus className="size-3.5" strokeWidth={2.5} aria-hidden /></span>;
  }
  return <span className={cn("rounded-full", state === "open" ? "size-7 border-2 border-hue/40" : "size-1.5 bg-fill-pressed")} />;
}

function PromiseRow({ promise, today }: { promise: PeriodPromise; today: string }) {
  const { text, avoid, kept, target, cells } = promise;
  return (
    <li data-hue={promise.color} className={cn(ROW, "gap-y-1.5 py-3")}>
      <span className="col-span-7 flex min-w-0 items-center gap-3 md:col-span-1">
        <PromiseChip color={promise.color} icon={promise.icon} />
        <span className="diri-body min-w-0 flex-1 truncate text-ink md:whitespace-normal">{text}</span>
        {target > 0 && (
          <span className={cn("diri-body shrink-0 tabular-nums", kept >= target ? "text-status-active-ink" : "text-ink-secondary")}>
            <span className="sr-only">kept </span>{kept}<span className="text-ink-muted">/{target}</span>
          </span>
        )}
      </span>
      {cells.map(({ key, state }) => (
        <span key={key} className="flex h-7 items-center justify-center">
          {/* What is open is only asked for today, until its week is full. On another day it is a weekly one that was not kept there */}
          <Cell state={state === "open" && (key !== today || (target > 0 && kept >= target)) ? "off" : state} avoid={avoid} />
          {SPOKEN[state] && <span className="sr-only">{formatDay(key, "EEEE")}: {SPOKEN[state]}</span>}
        </span>
      ))}
    </li>
  );
}

/** A promise's week as its own tile: a pillar for each day, marked above and dated below. */
function PromiseTile({ promise, today }: { promise: PeriodPromise; today: string }) {
  const { text, avoid, kept, target, cells } = promise;
  return (
    <li data-hue={promise.color} className="diri-surface-2 space-y-3 rounded-2xl p-4">
      <div className="flex items-center gap-3">
        <PromiseChip color={promise.color} icon={promise.icon} />
        <h3 className="diri-title min-w-0 flex-1 truncate text-ink">{text}</h3>
        {target > 0 && (
          <span className="diri-title shrink-0 tabular-nums text-ink"><span className="sr-only">kept </span>{kept}<span className="text-ink-muted">/{target}</span></span>
        )}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map(({ key, state }) => {
          const done = state === "kept";
          const lost = state === "missed" || (state === "unknown" && !avoid);
          const open = state === "open" && key === today && !(target > 0 && kept >= target);
          return (
            <span key={key} className="flex flex-col items-center gap-1.5">
              <span aria-hidden className="flex h-4 items-center text-ink">
                {done ? <Check className="size-4" strokeWidth={3} /> : lost ? <X className="size-3.5 text-ink-muted" strokeWidth={2.5} /> : null}
              </span>
              <span aria-hidden className={cn("h-16 w-full rounded-xl", done ? "diri-grow bg-hue" : open ? "border-2 border-hue" : key > today ? "border border-dashed border-border-strong" : "bg-fill-active")} />
              <span className={cn("diri-micro tabular-nums", key === today ? "font-semibold text-ink" : "text-ink-secondary")}>{formatDay(key, "EEEEE d")}</span>
              {SPOKEN[state] && <span className="sr-only">{formatDay(key, "EEEE")}: {SPOKEN[state]}</span>}
            </span>
          );
        })}
      </div>
    </li>
  );
}

/** One week as a table of pictures: each day as a ring, and each promise with its seven days under them. */
export function WeekGrid({ week, today }: { week: Period; today: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const known = week.days.flatMap(({ record }) => record ?? []);
  const hasEnergy = known.some((day) => day.energy !== null);
  const widgets = useWidgets();

  return (
    <>
      <section aria-label="Day by day" className="diri-surface-2 rounded-2xl px-3 pt-3 pb-1 md:px-4">
        <div className={cn(ROW, "pb-3")}>
          <span className="hidden md:block" />
          {week.days.map(({ key, record }) => {
            const name = (
              <span className={cn("diri-micro", key === today ? "font-medium text-ink" : "text-ink-secondary")}>{formatDay(key, "EEE")}</span>
            );
            return record ? (
              <button
                key={key}
                type="button"
                aria-label={`${formatDay(key, "EEEE, MMMM d")}: ${dayState(record)}`}
                aria-current={key === today ? "date" : undefined}
                onClick={() => setOpen(key)}
                className="diri-focus group flex flex-col items-center gap-1.5 rounded-xl py-1"
              >
                {name}
                <RecordRing day={record} isToday={key === today} className="size-9" />
              </button>
            ) : (
              <span key={key} className="flex flex-col items-center gap-1.5 py-1">
                {name}
                <span className="diri-body flex size-9 items-center justify-center tabular-nums text-ink-muted">{formatDay(key, "d")}</span>
              </span>
            );
          })}
        </div>

        {(widgets ? hasEnergy : week.promises.length > 0 || hasEnergy) && (
          <ul className="divide-y divide-border border-t border-border">
            {!widgets && week.promises.map((promise) => <PromiseRow key={promise.id} promise={promise} today={today} />)}
            {hasEnergy && (
              <li className={cn(ROW, "py-3")}>
                <span className="diri-caption hidden truncate text-ink-secondary md:block">Energy</span>
                {week.days.map(({ key, record }) => (
                  <span key={key} className="flex h-7 items-center justify-center">
                    {record?.energy ? (
                      <>
                        <EnergyBattery level={record.energy} className="h-6" />
                        {widgets && <span aria-hidden className="diri-micro ml-1 tabular-nums text-ink-secondary">{record.energy}</span>}
                        <span className="sr-only">{formatDay(key, "EEEE")}: {ENERGY_WORDS[record.energy - 1]}</span>
                      </>
                    ) : <span className="size-1.5 rounded-full bg-fill-pressed" />}
                  </span>
                ))}
              </li>
            )}
          </ul>
        )}
      </section>

      {widgets && week.promises.length > 0 && (
        <ul className="grid gap-3 lg:grid-cols-2">
          {week.promises.map((promise) => <PromiseTile key={promise.id} promise={promise} today={today} />)}
        </ul>
      )}

      {week.wins.length > 0 && (
        <section aria-labelledby="week-wins" className="space-y-3">
          <h2 id="week-wins" className="diri-title flex items-center gap-2 text-ink">
            <Trophy className="size-5 text-status-waiting-ink" strokeWidth={1.75} aria-hidden />
            Wins
          </h2>
          <ul className="diri-surface-2 divide-y divide-border overflow-hidden rounded-2xl">
            {week.wins.map(({ key, win }) => (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => setOpen(key)}
                  className="flex min-h-12 w-full gap-3 px-4 py-3 text-left transition-colors duration-140 hover:bg-fill-hover focus-visible:rounded-2xl focus-visible:-outline-offset-2"
                >
                  <span className="diri-body w-9 shrink-0 text-ink-secondary">{formatDay(key, "EEE")}</span>
                  <span className="diri-body min-w-0 wrap-anywhere text-ink">{win}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <DaySheet days={known} open={open} onOpen={setOpen} today={today} from="week" />
    </>
  );
}
