'use client';

import { Flame, TreePalm } from 'lucide-react';
import { useWidgets } from '@/components/look/look-provider';
import { Segments } from '@/components/look/segments';
import type { PromiseColor } from '@/lib/promise-look';
import { formatDay } from '@/lib/date-utils';
import { cn } from '@/lib/utils';
import type { Streak } from '@/use-cases/streaks';

const SIZE = 78;
const STROKE = 8.5;
const RADIUS = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * RADIUS;
/** Room between two parts of the ring, round ends included. */
const GAP = STROKE + 4;

export interface RingPart {
  id: string;
  color: PromiseColor;
  kept: boolean;
}

/** One part of the ring for each promise of today, in its own colour. */
function Ring({ parts, off }: { parts: RingPart[]; off: boolean }) {
  const kept = parts.filter((p) => p.kept).length;
  const slot = LENGTH / Math.max(1, parts.length);
  const length = parts.length > 1 ? Math.max(1, slot - GAP) : LENGTH;

  return (
    <div className="relative size-[78px] shrink-0" role="img" aria-label={off && parts.length === 0 ? 'Day off' : `${kept} of ${parts.length} kept today`}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="-rotate-90" fill="none" strokeWidth={STROKE} strokeLinecap="round" aria-hidden>
        {parts.length === 0 && <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} className="stroke-fill-active" />}
        {parts.map((part, i) => {
          const turn = `rotate(${(i * 360) / parts.length + (parts.length > 1 ? (GAP / 2 / LENGTH) * 360 : 0)} ${SIZE / 2} ${SIZE / 2})`;
          const arc = { cx: SIZE / 2, cy: SIZE / 2, r: RADIUS, transform: turn };
          return (
            <g key={part.id} data-hue={part.color}>
              <circle {...arc} strokeDasharray={`${length} ${LENGTH}`} className="stroke-hue/22" />
              <circle
                {...arc}
                strokeDasharray={`${part.kept ? length : 0} ${LENGTH}`}
                className={cn('stroke-hue transition-[stroke-dasharray,opacity] duration-500 ease-diri', !part.kept && 'opacity-0')}
              />
            </g>
          );
        })}
      </svg>
      <span aria-hidden className="absolute inset-0 flex items-center justify-center">
        {off && parts.length === 0 && <TreePalm className="size-8 shrink-0 text-ink-secondary" strokeWidth={1.5} />}
        {parts.length > 0 && (
          <span className="text-[20px] font-semibold tracking-[-0.02em] tabular-nums text-ink">
            {kept}<span className="font-normal text-ink-muted">/{parts.length}</span>
          </span>
        )}
      </span>
    </div>
  );
}

const run = (count: number) => (count === 1 ? '1 day' : `${count} days`);

function message(parts: RingPart[], streak: Streak, showStreak: boolean, open: number): { title?: string; text?: string } {
  const kept = parts.filter((p) => p.kept).length;
  const left = parts.length - kept;
  // What should be avoided can only be counted once the day is over
  if (left === 0 && open > 0) {
    return { title: parts.length > 0 ? 'All done, clean so far' : 'Clean so far', text: 'Finish the day tonight to count it.' };
  }
  if (parts.length === 0) return { title: 'Nothing is owed today' };
  if (left === 0) {
    const longest = showStreak && streak.current > 1 && streak.current === streak.best;
    return { title: 'Everything kept', text: longest ? 'Your longest run so far.' : undefined };
  }
  return {};
}

interface TodayHeroProps {
  parts: RingPart[];
  streak: Streak;
  showStreak: boolean;
  /** Things to avoid that nobody has answered yet. */
  open?: number;
  /** Today is a day off, and this is the first day after it, YYYY-MM-DD. */
  backOn?: string;
  /** Today, YYYY-MM-DD, when this is the top of the page. */
  day?: string;
}

/** The day, how far it is, and how long the run is. */
export function TodayHero({ parts, streak, showStreak, open = 0, backOn, day }: TodayHeroProps) {
  const { title, text } = backOn
    ? { title: 'Day off', text: `Until ${formatDay(backOn, 'EEEE, MMMM d')}` }
    : message(parts, streak, showStreak, open);
  const widgets = useWidgets();
  if (widgets) {
    const kept = parts.filter((p) => p.kept).length;
    const words = title && <p className="diri-subtitle text-ink">{title}</p>;
    return (
      <section aria-label="Today so far" className="space-y-3">
        <div className="flex items-end justify-between gap-4 px-1">
          {day ? (
            <h1 className="min-w-0 text-ink">
              <span className="diri-display block">{formatDay(day, 'EEEE')}</span>
              <span className="diri-body block text-ink-secondary">{formatDay(day, 'MMMM d')}</span>
            </h1>
          ) : <span />}
          {showStreak && streak.best > 0 && (
            <p className="flex items-baseline gap-1.5 tabular-nums">
              <span className="text-[44px] leading-none font-bold tracking-tight text-ink">{streak.current}</span>
              <span className="diri-caption text-ink-secondary">{streak.current === 1 ? 'day' : 'days'}<br />best {streak.best}</span>
            </p>
          )}
        </div>
        <div className="diri-surface-2 rounded-2xl p-5">
          <div className="flex items-center gap-4" role="img" aria-label={backOn && parts.length === 0 ? 'Day off' : `${kept} of ${parts.length} kept today`}>
            {backOn && parts.length === 0 ? <TreePalm className="size-10 text-ink-secondary" strokeWidth={1.5} aria-hidden /> : (
              <span aria-hidden className="text-[44px] leading-none font-bold tracking-tight tabular-nums text-ink">
                {kept}<span className="text-ink-muted">/{parts.length}</span>
              </span>
            )}
            <Segments parts={parts} className="flex-1" />
          </div>
          <div aria-live="polite" className={cn((title || text) && 'mt-3')}>
            {words}
            {text && <p className="diri-caption text-ink-secondary">{text}</p>}
          </div>
        </div>
      </section>
    );
  }
  return (
    <section aria-label="Today so far" className="flex items-center justify-between gap-4">
      <div className="min-w-0 space-y-1">
        {day && (
          <h1 className="text-ink">
            <span className="diri-display block">{formatDay(day, 'EEEE')}</span>
            <span className="diri-body block text-ink-secondary">{formatDay(day, 'MMMM d')}</span>
          </h1>
        )}
        {(title || text) && (
          <div aria-live="polite">
            {title && <p className="diri-subtitle text-ink">{title}</p>}
            {text && <p className="diri-caption text-ink-secondary">{text}</p>}
          </div>
        )}
        {showStreak && streak.best > 0 && (
          <p className="diri-caption flex flex-wrap items-center gap-x-1.5 tabular-nums text-ink-secondary">
            <Flame
              className={cn('size-3.5', streak.current > 0 ? 'fill-status-waiting text-status-waiting' : 'text-ink-muted')}
              strokeWidth={2}
              aria-hidden
            />
            {streak.current > 0 && <span className="font-medium text-ink">{run(streak.current)}</span>}
            {streak.best > streak.current && (
              <>
                {streak.current > 0 && <span aria-hidden className="text-ink-muted">·</span>}
                <span>best {streak.best}</span>
              </>
            )}
          </p>
        )}
      </div>
      <Ring parts={parts} off={Boolean(backOn)} />
    </section>
  );
}
