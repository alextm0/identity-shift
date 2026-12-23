"use client";

import { useId } from "react";
import { DotLoader } from "@/components/motion/dot-loader";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const RATINGS = Array.from({ length: 10 }, (_, i) => i + 1);

interface RateMonthProps {
  /** "December" */
  month: string;
  /** The month is not over yet. */
  running: boolean;
  value: number | null;
  onChange: (rating: number) => void;
  onDone: () => void;
  isSaving: boolean;
}

/** The first step of a month: how it felt, before the record can change the answer. Nothing is chosen beforehand. */
export function RateMonth({ month, running, value, onChange, onDone, isSaving }: RateMonthProps) {
  const id = useId();
  return (
    <section aria-labelledby={`${id}-title`} className="diri-surface-2 max-w-md space-y-5 rounded-2xl p-5">
      <div>
        <h2 id={`${id}-title`} className="diri-title text-ink">{running ? `How is ${month} so far?` : `How was ${month}?`}</h2>
        <p className="diri-body mt-0.5 text-ink-secondary">Rate it from memory. Your numbers come after.</p>
      </div>
      <div className="space-y-2">
        <div role="radiogroup" aria-labelledby={`${id}-title`} className="grid grid-cols-5 gap-2">
          {RATINGS.map((rating) => (
            <label
              key={rating}
              className={cn(
                "diri-body relative flex h-11 cursor-pointer items-center justify-center rounded-lg border tabular-nums transition-colors duration-140",
                "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus",
                rating === value ? "border-transparent bg-primary text-primary-foreground" : "border-border text-ink hover:bg-fill-hover"
              )}
            >
              <input
                type="radio"
                name={id}
                value={rating}
                checked={rating === value}
                disabled={isSaving}
                onChange={() => onChange(rating)}
                aria-label={`${rating} of 10`}
                className="sr-only"
              />
              {rating}
            </label>
          ))}
        </div>
        <div className="diri-caption flex justify-between text-ink-secondary">
          <span>1 is low</span>
          <span>10 is high</span>
        </div>
      </div>
      <Button type="button" size="lg" onClick={onDone} disabled={value === null || isSaving} aria-busy={isSaving} className="w-full sm:w-auto">
        {isSaving && <DotLoader label="Saving" />}
        Show the numbers
      </Button>
    </section>
  );
}
