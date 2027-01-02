"use client";

import { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { useWidgets } from "@/components/look/look-provider";
import { useScrub } from "@/components/motion/use-scrub";
import type { PromiseDay } from "@/use-cases/promise-days";
import type { PromiseWeekBar } from "@/use-cases/today";
import { indexAt, tick } from "@/lib/motion/gestures";
import { cn } from "@/lib/utils";
import { MARKED } from "./day-marks";

type States = Record<PromiseDay["state"], string>;

/** Drawn in the colour of the promise, from the nearest data-hue. */
const ON_SURFACE: States = {
  kept: "bg-hue",
  missed: "border border-border-strong bg-fill-hover/60",
  unknown: "border border-dashed border-border-strong/70",
  today: "border-[1.5px] border-ink/85",
  off: "bg-fill-active/70",
  future: "bg-fill-hover/45",
};
/** The card itself has the colour of the promise, so the marks are white. */
const ON_FILL: States = {
  kept: "bg-white",
  missed: "border border-white/55",
  unknown: "border border-dashed border-white/35",
  today: "border-[1.5px] border-white",
  off: "bg-white/25",
  future: "bg-white/14",
};

interface PromiseDaysProps {
  label: string;
  days: PromiseDay[];
  filled?: boolean;
  /** Days that stand out among the missed ones. */
  marked?: Set<string>;
}


const summary = (label: string, days: PromiseDay[]) => {
  const kept = days.filter((d) => d.state === "kept").length;
  const missed = days.filter((d) => d.state === "missed").length;
  const unknown = days.filter((d) => d.state === "unknown").length;
  return `${label}: ${kept} ${kept === 1 ? "day" : "days"} kept, ${missed + unknown} missed${unknown ? `, ${unknown} of them not logged` : ""}`;
};

const WORDS: States = { kept: "kept", missed: "missed", unknown: "not logged", today: "today", off: "day off", future: "to come" };

/** Trim trailing rows that are entirely in the future, so cards stay compact and focused on what happened. */
function trimFutureRows(days: PromiseDay[], cols = 14): PromiseDay[] {
  const lastPastOrToday = days.findLastIndex((d) => d.state !== "future");
  if (lastPastOrToday < 0) return days.slice(0, cols);
  const keepRows = Math.ceil((lastPastOrToday + 1) / cols);
  return days.slice(0, Math.min(days.length, keepRows * cols));
}

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

/** A day of the calendar with its date in it. */
function dated(state: PromiseDay["state"], filled?: boolean) {
  if (state === "kept") return filled ? "bg-white text-hue-fill" : "bg-hue-fill text-white";
  if (state === "today") return filled ? "border-2 border-white text-white" : "border-2 border-ink text-ink";
  if (state === "missed") return filled ? "bg-white/20 text-white" : "bg-fill-active text-ink-secondary";
  if (state === "unknown") return filled ? "border border-dashed border-white/50 text-white" : "border border-dashed border-ink-muted/60 text-ink-secondary";
  return filled ? "text-white/60" : "text-ink-muted";
}

/** The last five weeks up to this one, so that a long experiment stays short on Today. */
function lastWeeks(days: PromiseDay[], lead: number, weeks: number) {
  const now = days.findLastIndex((d) => d.state !== "future");
  const end = Math.ceil((lead + Math.max(0, now) + 1) / 7) * 7 - lead;
  return days.slice(Math.max(0, end - weeks * 7), Math.min(days.length, end));
}

/** One square per day, oldest first: filled when the promise was kept, an outline when it was missed. A finger reads them. */
export function PromiseDays({ label, days, filled, marked, trimFuture, weeks = 5 }: PromiseDaysProps & { trimFuture?: boolean; weeks?: number }) {
  const widgets = useWidgets();
  // Monday first, so that a column of the calendar is one weekday
  const lead = widgets && days.length ? (new Date(`${days[0].key}T00:00:00`).getDay() + 6) % 7 : 0;
  const trimmed = !trimFuture ? days : widgets ? lastWeeks(days, lead, weeks) : trimFutureRows(days);
  const visibleDays = trimmed;
  const firstColumn = widgets && visibleDays.length ? (new Date(`${visibleDays[0].key}T00:00:00`).getDay() + 6) % 7 + 1 : 1;
  const looks = filled ? ON_FILL : ON_SURFACE;
  const { read, readAt, letGo, slide } = useReadDays();
  const day = read === null ? undefined : visibleDays[read];

  return (
    <div className="relative">
      <div
        role="img"
        aria-label={summary(label, days)}
        data-no-swipe
        {...slide}
        onClick={(event) => {
          readAt(event.clientX, event.clientY, event.currentTarget);
          letGo();
        }}
        className={cn("grid touch-pan-y touch-pinch-zoom select-none", widgets ? "mx-auto max-w-sm grid-cols-7 justify-items-center gap-y-1.5" : "grid-cols-14 gap-1 sm:grid-cols-28")}
      >
        {widgets && WEEKDAYS.map((name, i) => <span key={i} className={cn("diri-micro font-semibold", filled ? "text-white/75" : "text-ink-muted")}>{name}</span>)}
        {visibleDays.map((day, i) => (
          <span
            key={day.key}
            data-day
            title={day.key}
            style={widgets && i === 0 ? { gridColumnStart: firstColumn } : undefined}
            className={cn(
              "transition-[background-color,scale] duration-140",
              widgets ? "diri-caption flex size-8.5 items-center justify-center rounded-full font-semibold tabular-nums" : "aspect-square rounded-[4px]",
              widgets ? dated(day.state, filled) : looks[day.state],
              (day.state === "missed" || day.state === "unknown") && marked?.has(day.key) && MARKED,
              i === read && "scale-135"
            )}
          >
            {widgets && Number(day.key.slice(8))}
          </span>
        ))}
      </div>
      {widgets && trimFuture && <KeptCount days={days} filled={filled} />}
      {day && <DayName day={day} />}
    </div>
  );
}

/** A column for each week, Monday at the top, with the months named above. */
export function PromiseGrid({ label, days, filled }: PromiseDaysProps) {
  const looks = filled ? ON_FILL : ON_SURFACE;
  const lead = days.length ? (new Date(`${days[0].key}T00:00:00`).getDay() + 6) % 7 : 0;
  const weeks = Math.ceil((lead + days.length) / 7);
  const { read, readAt, letGo, slide } = useReadDays();
  const day = read === null ? undefined : days[read];
  const ink = filled ? "text-white/75" : "text-ink-muted";
  const month = (week: number) => {
    const first = days[Math.max(0, week * 7 - lead)];
    const before = week > 0 ? days[Math.max(0, (week - 1) * 7 - lead)] : undefined;
    // A month with only its last week on the left would run into the next one's name
    const cut = week === 0 && weeks > 1 && days[7 - lead]?.key.slice(0, 7) !== first.key.slice(0, 7);
    return cut || before?.key.slice(0, 7) === first.key.slice(0, 7) ? "" : format(new Date(`${first.key}T00:00:00`), "MMM");
  };

  return (
    <div className="relative">
      <div className="mx-auto grid w-fit max-w-full grid-cols-[auto_auto] gap-x-2 gap-y-1">
        <span />
        <span aria-hidden className="grid auto-cols-[1.125rem] grid-flow-col gap-1">
          {Array.from({ length: weeks }, (_, week) => <span key={week} className={cn("diri-micro w-0 whitespace-nowrap", ink)}>{month(week)}</span>)}
        </span>
        <span aria-hidden className="grid grid-rows-7 gap-1">
          {WEEKDAYS.map((name, i) => <span key={i} className={cn("diri-micro flex h-4.5 items-center", ink)}>{name}</span>)}
        </span>
        <div
          role="img"
          aria-label={summary(label, days)}
          data-no-swipe
          {...slide}
          onClick={(event) => {
            readAt(event.clientX, event.clientY, event.currentTarget);
            letGo();
          }}
          className="grid touch-pan-y touch-pinch-zoom grid-flow-col grid-rows-7 gap-1 select-none auto-cols-[1.125rem]"
        >
          {days.map((day, i) => (
            <span
              key={day.key}
              data-day
              title={day.key}
              style={i === 0 ? { gridRowStart: lead + 1 } : undefined}
              className={cn("size-4.5 rounded-[5px] transition-[background-color,scale] duration-140", looks[day.state], i === read && "scale-135")}
            />
          ))}
        </div>
      </div>
      <KeptCount days={days} filled={filled} />
      {day && <DayName day={day} />}
    </div>
  );
}

/** Which day is under a finger. Its name stays for a moment after the finger lifts. */
function useReadDays() {
  const [read, setRead] = useState<number | null>(null);
  const under = useRef<number | null>(null);
  const fade = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(fade.current), []);

  const readAt = (x: number, y: number, grid: Element) => {
    const next = indexAt(x, y, [...grid.querySelectorAll("[data-day]")].map((square) => square.getBoundingClientRect()));
    if (next !== under.current && under.current !== null) tick();
    under.current = next;
    setRead(next);
    clearTimeout(fade.current);
  };
  const letGo = () => {
    under.current = null;
    clearTimeout(fade.current);
    fade.current = setTimeout(() => setRead(null), 2500);
  };
  const slide = useScrub({ onScrub: readAt, onEnd: letGo, onCancel: letGo });
  return { read, readAt, letGo, slide };
}

function DayName({ day }: { day: PromiseDay }) {
  return (
    <p aria-hidden className="diri-caption diri-surface-3 diri-shadow-2 pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 rounded-full px-3 py-1 whitespace-nowrap text-ink tabular-nums">
      {format(new Date(`${day.key}T00:00:00`), "EEE d MMM")}, {WORDS[day.state]}
    </p>
  );
}

function KeptCount({ days, filled }: { days: PromiseDay[]; filled?: boolean }) {
  const kept = days.filter((d) => d.state === "kept").length;
  const counted = days.filter((d) => d.state === "kept" || d.state === "missed" || d.state === "unknown").length;
  // On the first day there is nothing to count yet
  if (counted === 0) return null;
  return (
    <p aria-hidden className={cn("diri-caption mt-3 tabular-nums", filled ? "text-white" : "text-ink-secondary")}>
      <span className={cn("diri-body font-bold", !filled && "text-ink")}>{kept}</span>
      {" of "}
      {counted} {counted === 1 ? "day" : "days"} kept
    </p>
  );
}

/** Monday to Sunday, one circle per day. */
export function PromiseWeek({ label, days, filled }: PromiseDaysProps) {
  const looks = filled ? ON_FILL : ON_SURFACE;
  const widgets = useWidgets();
  return (
    <div role="img" aria-label={`This week, ${summary(label, days)}`} className="grid grid-cols-7">
      {days.map((day) => (
        <span key={day.key} className="flex flex-col items-center gap-1.5">
          <span className={cn("diri-micro", filled ? "text-white" : "text-ink-secondary")}>
            {format(new Date(`${day.key}T00:00:00`), "EEEEE")}
          </span>
          {widgets ? (
            <span className={cn("diri-caption flex size-9 items-center justify-center rounded-full font-semibold tabular-nums", dated(day.state, filled))}>{Number(day.key.slice(8))}</span>
          ) : <span className={cn("size-6 rounded-full transition-colors duration-180", looks[day.state])} />}
        </span>
      ))}
    </div>
  );
}

/** One bar per week, as high as the share that was kept. */
export function PromiseWeeks({ label, weeks, filled }: { label: string; weeks: PromiseWeekBar[]; filled?: boolean }) {
  const spoken = weeks.map((w) => `${w.kept} of ${w.target}`).join(", ");
  return (
    <div role="img" aria-label={`${label}, week by week: ${spoken}`} className="flex justify-center gap-2">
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
