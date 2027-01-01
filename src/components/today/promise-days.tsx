"use client";

import { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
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

/** One square per day, oldest first: filled when the promise was kept, an outline when it was missed. A finger reads them. */
export function PromiseDays({ label, days, filled, marked, trimFuture }: PromiseDaysProps & { trimFuture?: boolean }) {
  const visibleDays = trimFuture ? trimFutureRows(days) : days;
  const looks = filled ? ON_FILL : ON_SURFACE;
  const [read, setRead] = useState<number | null>(null);
  const under = useRef<number | null>(null);
  const fade = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(fade.current), []);

  const nameAt = (x: number, y: number, grid: Element) => {
    const next = indexAt(x, y, [...grid.children].map((square) => square.getBoundingClientRect()));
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
  const slide = useScrub({ onScrub: nameAt, onEnd: letGo, onCancel: letGo });
  const day = read === null ? undefined : visibleDays[read];

  return (
    <div className="relative">
      <div
        role="img"
        aria-label={summary(label, days)}
        data-no-swipe
        {...slide}
        onClick={(event) => {
          nameAt(event.clientX, event.clientY, event.currentTarget);
          letGo();
        }}
        className="grid touch-pan-y touch-pinch-zoom select-none grid-cols-14 gap-1 sm:grid-cols-28"
      >
        {visibleDays.map((day, i) => (
          <span
            key={day.key}
            title={day.key}
            className={cn("aspect-square rounded-[4px] transition-[background-color,scale] duration-140", looks[day.state], (day.state === "missed" || day.state === "unknown") && marked?.has(day.key) && MARKED, i === read && "scale-135")}
          />
        ))}
      </div>
      {day && (
        <p aria-hidden className="diri-caption diri-surface-3 diri-shadow-2 pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 rounded-full px-3 py-1 whitespace-nowrap text-ink tabular-nums">
          {format(new Date(`${day.key}T00:00:00`), "EEE d MMM")}, {WORDS[day.state]}
        </p>
      )}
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
