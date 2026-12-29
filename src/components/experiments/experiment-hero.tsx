import type { ReactNode } from 'react';
import Link from 'next/link';
import { Flag } from 'lucide-react';

interface ExperimentHeroProps {
  name: string;
  href: string;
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
export function ExperimentHero({ name, href, serves = [], day, length, from, to, kept, over, corner, children }: ExperimentHeroProps) {
  const at = length > 0 ? Math.min(100, Math.max(0, (day / length) * 100)) : 0;

  return (
    <section className="diri-surface-2 flex flex-col gap-4 rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="diri-title wrap-anywhere text-ink">
            <Link href={href} className="underline-offset-4 hover:underline">{name}</Link>
          </h2>
          {serves.map((goal) => (
            <p key={goal} className="diri-caption flex items-start gap-1.5 text-ink-secondary">
              <Flag className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
              <span className="min-w-0 wrap-anywhere"><span className="sr-only">For your goal: </span>{goal}</span>
            </p>
          ))}
        </div>
        {corner}
      </div>

      {day === 0 ? <p className="diri-display text-ink">Starts {from}</p> : (
        <div className="flex flex-col gap-1">
          {over && <p className="diri-body text-ink">It is over</p>}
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
