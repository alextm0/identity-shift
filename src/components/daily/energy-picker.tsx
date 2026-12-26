"use client";

import { useScrub } from "@/components/motion/use-scrub";
import { indexAt, tick } from "@/lib/motion/gestures";
import { cn } from "@/lib/utils";

interface EnergyPickerProps {
  labelledBy: string;
  value: number | null;
  onChange: (value: number | null) => void;
  className?: string;
}

const LEVELS = [
  { word: "Drained", height: "h-3.5" },
  { word: "Low", height: "h-5.5" },
  { word: "Okay", height: "h-7.5" },
  { word: "Good", height: "h-9.5" },
  { word: "Charged", height: "h-11.5" },
];

/** 1 to 5, as bars that rise. Tap one or slide across them. Tapping the chosen one again takes it back. */
export function EnergyPicker({ labelledBy, value, onChange, className }: EnergyPickerProps) {
  const choose = (level: number) => {
    if (level === value) return;
    tick();
    onChange(level);
  };

  const scrub = useScrub({
    onScrub: (x, y, group) => choose(indexAt(x, y, [...group.querySelectorAll("button")].map((b) => b.getBoundingClientRect())) + 1),
    onEnd: () => {},
  });

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const next = {
      ArrowRight: Math.min(5, (value ?? 0) + 1),
      ArrowUp: Math.min(5, (value ?? 0) + 1),
      ArrowLeft: Math.max(1, (value ?? 2) - 1),
      ArrowDown: Math.max(1, (value ?? 2) - 1),
      Home: 1,
      End: 5,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    choose(next);
    event.currentTarget.querySelectorAll("button")[next - 1]?.focus();
  };

  return (
    <div className="diri-surface-2 rounded-2xl px-2 pt-2.5 pb-1.5">
      <p aria-live="polite" className="flex items-baseline justify-between gap-3 px-2">
        <span className={cn("diri-title", value ? "text-ink" : "text-ink-muted")}>{value ? LEVELS[value - 1].word : "Not set"}</span>
        {value && <span className="diri-caption text-ink-muted tabular-nums">{value} of 5</span>}
      </p>
      <div role="group" aria-labelledby={labelledBy} {...scrub} onKeyDown={onKeyDown} className="mt-1 grid touch-pan-y select-none grid-cols-5">
        {LEVELS.map(({ height }, index) => {
          const level = index + 1;
          const lit = value !== null && level <= value;
          return (
            <button
              key={level}
              type="button"
              aria-label={`Energy ${level} of 5`}
              aria-pressed={value === level}
              onClick={() => {
                if (value !== level) return choose(level);
                tick();
                onChange(null);
              }}
              className={cn("diri-focus group flex h-18 flex-col items-center justify-end gap-1 rounded-xl px-1 pb-0.5", className)}
            >
              <span
                aria-hidden
                style={{ transitionDelay: `${index * 20}ms` }}
                className={cn(
                  "w-full max-w-11 origin-bottom rounded-md transition-[background-color,scale] duration-140 ease-diri group-active:scale-y-90",
                  height,
                  lit ? "bg-primary" : "bg-fill-active group-hover:bg-fill-pressed"
                )}
              />
              <span aria-hidden className={cn("diri-micro tabular-nums", value === level ? "text-ink" : "text-ink-muted")}>{level}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
