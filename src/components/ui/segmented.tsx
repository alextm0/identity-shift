"use client";

import { useId } from "react";
import { motion } from "framer-motion";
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

/** One choice out of a few short ones. Arrow keys move the choice, like any radio group. */
export function Segmented<T extends string | number>({
  label, labelledBy, value, options, onChange, disabled, className,
}: SegmentedProps<T>) {
  const id = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-labelledby={labelledBy}
      className={cn("diri-surface-2 grid auto-cols-fr grid-flow-col gap-0.5 rounded-xl p-0.5", className)}
    >
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <label
            key={option.value}
            className={cn(
              "diri-body relative flex h-[calc(var(--control-h)-6px)] items-center justify-center rounded-lg px-3 text-center whitespace-nowrap transition-colors duration-140 pointer-coarse:h-11",
              "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus",
              checked ? "text-ink" : "text-ink-secondary hover:text-ink",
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
            {checked && (
              <motion.span layoutId={id} transition={SPRING_FAST} aria-hidden className="absolute inset-0 rounded-lg bg-fill-active" />
            )}
            <span className="relative">{option.label}</span>
          </label>
        );
      })}
    </div>
  );
}
