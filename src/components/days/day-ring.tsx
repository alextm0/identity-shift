import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const SIZE = 40;
const STROKE = 3;
const RADIUS = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * RADIUS;

interface DayRingProps {
  kept: number;
  due: number;
  isToday?: boolean;
  /** Something was written, so a day with nothing kept is not an unknown one. */
  written?: boolean;
  /** Nothing was asked: a day off, one outside every experiment, or one that has not come. */
  quiet?: boolean;
  className?: string;
  children: ReactNode;
}

/** One day, wherever it is shown. The ring closes as more of the day is kept, and a full day is filled in. */
export function DayRing({ kept, due, isToday, written, quiet, className, children }: DayRingProps) {
  const share = due > 0 ? Math.min(1, kept / due) : 0;
  return (
    <span
      className={cn(
        "diri-body relative flex size-10 shrink-0 items-center justify-center rounded-full tabular-nums transition-colors duration-180",
        share === 1 ? "bg-status-active text-status-active-fg" : quiet ? "text-ink-muted" : "text-ink group-hover:bg-fill-hover",
        written && kept === 0 && !quiet && "bg-fill-active",
        className
      )}
    >
      {share < 1 && !quiet && (
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0 size-full -rotate-90" fill="none" strokeWidth={STROKE} aria-hidden>
          <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} className={isToday ? "stroke-ink-muted" : "stroke-fill-active"} />
          {share > 0 && (
            <circle
              cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} strokeLinecap="round"
              strokeDasharray={`${share * LENGTH} ${LENGTH}`}
              className="stroke-status-active transition-[stroke-dasharray] duration-280 ease-diri"
            />
          )}
        </svg>
      )}
      {children}
    </span>
  );
}
