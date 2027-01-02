import type { ReactNode } from 'react';

const SIZE = 64;
const STROKE = 5;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;

/** The icon of a promise in a ring that closes as its experiment is kept. */
export function QuestBadge({ done, of, children }: { done: number; of: number; children: ReactNode }) {
  const share = of > 0 ? Math.min(1, done / of) : 0;
  return (
    <span aria-hidden className="relative flex size-16 shrink-0 items-center justify-center">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} fill="none" strokeWidth={STROKE} strokeLinecap="round" className="absolute inset-0 -rotate-90">
        <circle cx={SIZE / 2} cy={SIZE / 2} r={R} className="stroke-hue/22" />
        {share > 0 && <circle cx={SIZE / 2} cy={SIZE / 2} r={R} strokeDasharray={`${share * C} ${C}`} className="stroke-hue" />}
      </svg>
      <span className="flex size-11 items-center justify-center rounded-full bg-hue-fill text-white">{children}</span>
    </span>
  );
}

const STEPS = [7, 14, 30, 60, 100, 200];

/** The way to the end of the experiment, with the numbers on it that are passed on the way. */
export function QuestBar({ done, of, label }: { done: number; of: number; label: string }) {
  const at = of > 0 ? Math.min(100, (done / of) * 100) : 0;
  // A step that would run into the last number is left out
  const marks = [0, ...STEPS.filter((step) => step < of * 0.85), of];
  return (
    <div>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={of} aria-valuenow={done} aria-valuetext={`${done} of ${of}`} className="h-3 overflow-hidden rounded-full bg-fill-active">
        <span className="block h-full rounded-full bg-hue" style={{ width: `${at}%` }} />
      </div>
      <div aria-hidden className="diri-micro relative mt-1.5 h-4 tabular-nums text-ink-muted">
        {marks.map((mark) => {
          const left = of > 0 ? (mark / of) * 100 : 0;
          return <span key={mark} className="absolute" style={{ left: `${left}%`, translate: `-${left}% 0` }}>{mark}</span>;
        })}
      </div>
    </div>
  );
}
