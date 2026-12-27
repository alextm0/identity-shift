"use client";

import { useRef, useState } from "react";
import { useScrub } from "@/components/motion/use-scrub";
import { ENERGY_WORDS, EnergyBattery } from "@/components/days/energy-battery";
import { indexAt, tick } from "@/lib/motion/gestures";
import { cn } from "@/lib/utils";

interface EnergyPickerProps {
  labelledBy: string;
  value: number | null;
  onChange: (value: number | null) => void;
  className?: string;
}

/** 1 to 5, as batteries that fill. Tap one or slide across them. Tapping the chosen one again takes it back. */
export function EnergyPicker({ labelledBy, value, onChange, className }: EnergyPickerProps) {
  const choose = (level: number) => {
    if (level === value) return;
    tick();
    onChange(level);
  };

  // Where a sliding finger is. Chosen when it lifts: a finger that turns out to be scrolling changes nothing.
  const [under, setUnder] = useState<number | null>(null);
  const finger = useRef<number | null>(null);
  const settle = () => {
    finger.current = null;
    setUnder(null);
  };
  const scrub = useScrub({
    onScrub: (x, y, group) => {
      const level = indexAt(x, y, [...group.querySelectorAll("button")].map((b) => b.getBoundingClientRect())) + 1;
      if (level !== (finger.current ?? value)) tick();
      finger.current = level;
      setUnder(level);
    },
    onEnd: () => {
      const level = finger.current;
      settle();
      if (level !== null && level !== value) onChange(level);
    },
    onCancel: settle,
  });
  const shown = under ?? value;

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
    <div className="diri-surface-2 rounded-2xl px-2 pt-3 pb-2">
      <div role="group" aria-labelledby={labelledBy} {...scrub} onKeyDown={onKeyDown} className="grid touch-pan-y touch-pinch-zoom select-none grid-cols-5">
        {ENERGY_WORDS.map((word, index) => {
          const level = index + 1;
          return (
            <button
              key={word}
              type="button"
              aria-label={`Energy ${level} of 5`}
              aria-pressed={shown === level}
              onClick={() => {
                if (value !== level) return choose(level);
                tick();
                onChange(null);
              }}
              className={cn("diri-focus group flex h-18 items-center justify-center rounded-xl transition-colors duration-140 hover:bg-fill-hover", shown === level && "bg-fill-active", className)}
            >
              <EnergyBattery
                level={level}
                lit={shown === level}
                className={cn("h-11 transition-[scale] duration-180 ease-diri group-active:scale-90", shown === level && "scale-115")}
              />
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className={cn("diri-body pt-1.5 text-center", shown ? "font-medium text-ink" : "text-ink-muted")}>
        {shown ? ENERGY_WORDS[shown - 1] : "Not set"}
        {shown && <span className="sr-only">, {shown} of 5</span>}
      </p>
    </div>
  );
}
