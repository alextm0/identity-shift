"use client";

import { useId, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useScrub } from "@/components/motion/use-scrub";
import { indexAt, tick } from "@/lib/motion/gestures";
import { SPRING_FAST } from "@/lib/motion/springs";
import { cn } from "@/lib/utils";

interface SegmentedProps<T extends string | number> {
  /** What is being chosen, for screen readers, unless a visible label is named with `labelledBy`. */
  label?: string;
  labelledBy?: string;
  value: T | null;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
}

/** One choice out of a few short ones. Arrow keys move the choice, like any radio group, and a finger can drag it. */
export function Segmented<T extends string | number>({
  label, labelledBy, value, options, onChange, disabled, className,
}: SegmentedProps<T>) {
  const id = useId();
  // Where the finger is. It is chosen when it lifts, so that what saves at once saves once.
  const [under, setUnder] = useState<T | null>(null);
  const finger = useRef<T | null>(null);
  const settle = () => {
    finger.current = null;
    setUnder(null);
  };
  const slide = useScrub({
    onScrub: (x, y, group) => {
      if (disabled) return;
      const boxes = [...group.querySelectorAll("label")].map((label) => label.getBoundingClientRect());
      const next = options[indexAt(x, y, boxes)].value;
      if (next === finger.current) return;
      if (finger.current !== null) tick();
      finger.current = next;
      setUnder(next);
    },
    onEnd: () => {
      const chosen = finger.current;
      settle();
      if (chosen !== null && chosen !== value) onChange(chosen);
    },
    onCancel: settle,
  });
  const shown = under ?? value;
  return (
    <div
      data-no-swipe
      {...slide}
      role="radiogroup"
      aria-label={label}
      aria-labelledby={labelledBy}
      className={cn("diri-surface-2 grid touch-pan-y touch-pinch-zoom select-none auto-cols-fr grid-flow-col gap-0.5 rounded-xl p-0.5", className)}
    >
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <label
            key={option.value}
            className={cn(
              "diri-caption relative flex h-[calc(var(--control-h)-6px)] items-center justify-center rounded-lg px-3 text-center font-medium whitespace-nowrap transition-colors duration-140 pointer-coarse:h-11",
              "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus",
              option.value === shown ? "text-ink" : "text-ink-secondary hover:text-ink",
              disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"
            )}
          >
            <input
              type="radio"
              name={id}
              value={option.value}
              checked={checked}
              disabled={disabled}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.value === shown && (
              <motion.span layoutId={id} transition={SPRING_FAST} data-segment-pill aria-hidden className="absolute inset-0 rounded-lg bg-fill-active" />
            )}
            <span className="relative">{option.label}</span>
          </label>
        );
      })}
    </div>
  );
}
