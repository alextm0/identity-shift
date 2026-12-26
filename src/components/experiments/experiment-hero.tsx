import type { ReactNode } from 'react';
import Link from 'next/link';

interface ExperimentHeroProps {
  name: string;
  href: string;
  /** The words written for it. */
  why?: string[];
  /** The goals of the year it serves. */
  serves?: string[];
  /** 0 before the first day. */
  day: number;
  length: number;
  /** "Dec 11" */
  from: string;
  to: string;
  /** Percent of the decided days that were kept. */
  kept: number | null;
  /** Past its last day and not decided. */
  over?: boolean;
  /** The top right corner. */
  corner?: ReactNode;
  children?: ReactNode;
}

/** Where an experiment stands: a big day, a big share and a bar from its first day to its last. */
export function ExperimentHero({ name, href, why = [], serves = [], day, length, from, to, kept, over, corner, children }: ExperimentHeroProps) {
  const at = length > 0 ? Math.min(100, Math.max(0, (day / length) * 100)) : 0;

  return (
    <section className="diri-surface-2 space-y-4 rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="diri-title wrap-anywhere text-ink">
            <Link href={href} className="underline-offset-4 hover:underline">{name}</Link>
          </h2>
          {why.map((words) => (
            <p key={words} className="diri-caption wrap-anywhere text-ink-secondary">{words}</p>
          ))}
          {serves.map((goal) => (
            <p key={goal} className="diri-caption wrap-anywhere text-ink-secondary">For your goal: {goal}</p>
          ))}
        </div>
        {corner}
      </div>

      {day === 0 ? <p className="diri-display text-ink">Starts {from}</p> : (
        <div className="space-y-1">
          {over && <p className="diri-body text-ink">Over. Decide what comes next.</p>}
          <div className="flex items-end justify-between gap-4">
            <p className="flex items-baseline gap-2">
              <span className="text-[2.75rem] leading-none font-medium tabular-nums text-ink">{day}</span>
              <span className="diri-caption text-ink-secondary">of {length} days</span>
            </p>
            {kept !== null && (
              <p className="flex items-baseline gap-1.5">
                <span className="diri-display tabular-nums text-ink">{kept}%</span>
                <span className="diri-caption text-ink-secondary">kept</span>
              </p>
            )}
          </div>
        </div>
      )}

      <div>
        <div
          role="progressbar"
          aria-label={name}
          aria-valuemin={0}
          aria-valuemax={length}
          aria-valuenow={day}
          aria-valuetext={`Day ${day} of ${length}`}
          className="relative h-5"
        >
          <span aria-hidden className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 overflow-hidden rounded-full bg-fill-active">
            <span className="block h-full rounded-full bg-primary" style={{ width: `${at}%` }} />
          </span>
          {day > 0 && (
            <span
              aria-hidden
              className="absolute top-0 size-5 -translate-x-1/2 rounded-full border-4 border-primary bg-surface-2"
              style={{ left: `clamp(0.625rem, ${at}%, calc(100% - 0.625rem))` }}
            />
          )}
        </div>
        <div aria-hidden className="diri-micro mt-1 flex justify-between tabular-nums text-ink-muted">
          <span>{from}</span>
          <span>{to}</span>
        </div>
      </div>
      {children}
    </section>
  );
}
