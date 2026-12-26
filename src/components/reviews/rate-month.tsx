"use client";

import { useId, useRef, useState } from "react";
import { DotLoader } from "@/components/motion/dot-loader";
import { useScrub } from "@/components/motion/use-scrub";
import { Button } from "@/components/ui/button";
import { indexAt, tick } from "@/lib/motion/gestures";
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
  // A finger can slide along the numbers until it feels right. Lifting it chooses: scrolling the page does not.
  const [under, setUnder] = useState<number | null>(null);
  const finger = useRef<number | null>(null);
  const settle = () => {
    finger.current = null;
    setUnder(null);
  };
  const slide = useScrub({
    onScrub: (x, y, group) => {
      if (isSaving) return;
      const boxes = [...group.querySelectorAll("label")].map((label) => label.getBoundingClientRect());
      const rating = indexAt(x, y, boxes) + 1;
      if (rating !== (finger.current ?? value)) tick();
      finger.current = rating;
      setUnder(rating);
    },
    onEnd: () => {
      const rating = finger.current;
      settle();
      if (rating !== null && rating !== value) onChange(rating);
    },
    onCancel: settle,
  });
  const shown = under ?? value;
  return (
    <section aria-labelledby={`${id}-title`} className="diri-surface-2 max-w-md space-y-5 rounded-2xl p-5">
      <div>
        <h2 id={`${id}-title`} className="diri-title text-ink">{running ? `How is ${month} so far?` : `How was ${month}?`}</h2>
        <p className="diri-body mt-0.5 text-ink-secondary">Rate it from memory. Your numbers come after.</p>
      </div>
      <div className="space-y-2">
        <div role="radiogroup" aria-labelledby={`${id}-title`} {...slide} className="grid touch-pan-y touch-pinch-zoom select-none grid-cols-5 gap-2">
          {RATINGS.map((rating) => (
            <label
              key={rating}
              className={cn(
                "diri-body relative flex h-11 cursor-pointer items-center justify-center rounded-lg border tabular-nums transition-[background-color,border-color,color,scale] duration-140 ease-diri",
                "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus",
                rating === shown
                  ? "scale-105 border-transparent bg-primary text-primary-foreground"
                  : shown !== null && rating < shown
                    ? "border-transparent bg-primary/20 text-ink"
                    : "border-border text-ink hover:bg-fill-hover"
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
