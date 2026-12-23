"use client";

import { useId } from "react";
import { motion } from "framer-motion";
import { SPRING_FAST } from "@/lib/motion/springs";
import { cn } from "@/lib/utils";

interface EnergyPickerProps {
  labelledBy: string;
  value: number | null;
  onChange: (value: number | null) => void;
  className?: string;
}

/** 1 to 5. Tapping the chosen one again takes it back. */
export function EnergyPicker({ labelledBy, value, onChange, className }: EnergyPickerProps) {
  const id = useId();
  return (
    <div className="space-y-2">
      <div role="group" aria-labelledby={labelledBy} className="diri-surface-2 grid grid-cols-5 gap-0.5 rounded-xl p-0.5">
        {[1, 2, 3, 4, 5].map((i) => {
          const chosen = value === i;
          return (
            <button
              key={i}
              type="button"
              aria-label={`Energy ${i} of 5`}
              aria-pressed={chosen}
              onClick={() => onChange(chosen ? null : i)}
              className={cn(
                "diri-body diri-focus relative h-[var(--control-h)] rounded-lg tabular-nums transition-colors duration-140",
                chosen ? "text-ink" : "text-ink-secondary hover:text-ink",
                className
              )}
            >
              {chosen && (
                <motion.span layoutId={id} transition={SPRING_FAST} aria-hidden className="absolute inset-0 rounded-lg bg-fill-active" />
              )}
              <span className="relative">{i}</span>
            </button>
          );
        })}
      </div>
      <div className="diri-caption flex justify-between text-ink-muted">
        <span>Low</span>
        <span>High</span>
      </div>
    </div>
  );
}
