"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { cn } from "@/lib/utils";

const MAX = 10;

const PARTS = [
  { label: "Share of promises kept", weight: "0.5" },
  { label: "Share of days logged", weight: "0.3" },
  { label: "Average over your goals", weight: "0.2" },
];

/**
 * Only the thumb is drawn: the track is the bar behind it. The input is placed so that the middle
 * of its 20px thumb sits at rating / 10 of the bar, although the scale starts at 1.
 */
const SLIDER = cn(
  "absolute inset-y-0 left-[calc(10%-10px)] w-[calc(90%+20px)] cursor-pointer appearance-none bg-transparent outline-none",
  "[&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary",
  "[&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-primary",
  "focus-visible:[&::-webkit-slider-thumb]:outline-2 focus-visible:[&::-webkit-slider-thumb]:outline-offset-2 focus-visible:[&::-webkit-slider-thumb]:outline-focus",
  "focus-visible:[&::-moz-range-thumb]:outline-2 focus-visible:[&::-moz-range-thumb]:outline-offset-2 focus-visible:[&::-moz-range-thumb]:outline-focus"
);

interface IntegrityMirrorProps {
  /** 1 to 10 */
  selfRating: number;
  /** 0 to 10, worked out from the record */
  realityRating: number;
  onSelfRatingChange: (rating: number) => void;
}

function verdict(gap: number) {
  if (Math.abs(gap) <= 1) return "You saw it clearly";
  return gap > 0 ? "It felt better than it was" : "It went better than it felt";
}

function Score({ value }: { value: string }) {
  return (
    <span className="diri-body text-ink-secondary">
      <span className="diri-title tabular-nums text-ink">{value}</span> of {MAX}
    </span>
  );
}

export function IntegrityMirror({ selfRating, realityRating, onSelfRatingChange }: IntegrityMirrorProps) {
  const [showFormula, setShowFormula] = useState(false);
  const gap = selfRating - realityRating;
  const points = `${gap > 0 ? "+" : ""}${gap.toFixed(1)}`.replace("-", "−");

  return (
    <section aria-labelledby="mirror-title" className="space-y-3">
      <h2 id="mirror-title" className="diri-title text-ink">How it felt and what the record shows</h2>
      <div className="diri-surface-2 divide-y divide-border rounded-2xl">
        <div className="space-y-4 px-4 py-4 sm:px-5">
          <div>
            <div className="flex items-baseline justify-between gap-4">
              <label htmlFor="self-rating" className="diri-body text-ink">How it felt</label>
              <Score value={String(selfRating)} />
            </div>
            <div className="relative flex h-11 items-center">
              <div aria-hidden className="h-1 w-full overflow-hidden rounded-full bg-fill-active">
                <div className="h-full bg-primary" style={{ width: `${selfRating * 10}%` }} />
              </div>
              <input
                id="self-rating"
                type="range"
                min={1}
                max={MAX}
                step={0.5}
                value={selfRating}
                aria-valuetext={`${selfRating} of ${MAX}`}
                onChange={(e) => onSelfRatingChange(parseFloat(e.target.value))}
                className={SLIDER}
              />
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between gap-4">
              <p className="diri-body text-ink">The record</p>
              <Score value={realityRating.toFixed(1)} />
            </div>
            <ProgressBar
              label={`The record: ${realityRating.toFixed(1)} of ${MAX}`}
              value={realityRating * 10}
              className="mt-3"
            />
          </div>
        </div>

        <div className="flex items-baseline justify-between gap-4 px-4 py-3.5 sm:px-5">
          <p className="diri-body text-ink">{verdict(gap)}</p>
          <p className="diri-body shrink-0 tabular-nums text-ink-secondary">{points} points</p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4">
        <p className="diri-caption text-ink-secondary">From promises kept and days logged.</p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-expanded={showFormula}
          aria-controls="mirror-formula"
          onClick={() => setShowFormula(!showFormula)}
          className="-mx-3"
        >
          {showFormula ? "Hide how" : "Show how"}
        </Button>
      </div>
      {showFormula && (
        <dl id="mirror-formula" className="diri-body divide-y divide-border border-y border-border tabular-nums text-ink-secondary">
          {PARTS.map((part) => (
            <div key={part.label} className="flex justify-between gap-4 py-2">
              <dt>{part.label}</dt>
              <dd>× {part.weight}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-4 py-2 text-ink">
            <dt>The record</dt>
            <dd>{realityRating.toFixed(1)}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}
