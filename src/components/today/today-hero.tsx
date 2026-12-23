import { Flame, TreePalm } from 'lucide-react';
import type { PromiseColor } from '@/lib/promise-look';
import { formatDay } from '@/lib/date-utils';
import { cn } from '@/lib/utils';
import type { Streak } from '@/use-cases/streaks';

const SIZE = 104;
const STROKE = 11;
const RADIUS = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * RADIUS;
/** Room between two parts of the ring, round ends included. */
const GAP = STROKE + 5;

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
    <div className="relative size-26 shrink-0" role="img" aria-label={off && parts.length === 0 ? 'Day off' : `${kept} of ${parts.length} kept today`}>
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
        {off && parts.length === 0 && <TreePalm className="size-9 text-ink-secondary" strokeWidth={1.5} />}
        {parts.length > 0 && (
          <span className="diri-display tabular-nums text-ink">
            {kept}<span className="text-ink-secondary">/{parts.length}</span>
          </span>
        )}
      </span>
    </div>
  );
}

const inARow = (count: number) => (count === 1 ? '1 day' : `${count} days in a row`);

function message(parts: RingPart[], streak: Streak, showStreak: boolean, open: number) {
  const kept = parts.filter((p) => p.kept).length;
  const left = parts.length - kept;
  // What should be avoided can only be counted once the day is over
  if (left === 0 && open > 0) {
    return { title: parts.length > 0 ? 'All done, clean so far' : 'Clean so far', text: 'Finish the day tonight to count it.' };
  }
  if (parts.length === 0) return { title: 'Nothing is owed today', text: 'What you keep anyway still counts.' };
  if (left === 0) {
    const longest = showStreak && streak.current > 1 && streak.current === streak.best;
    return { title: 'Everything kept', text: longest ? 'Your longest run so far.' : 'The day is done.' };
  }
  if (kept > 0) return { title: `${left} to go`, text: `${kept} kept already.` };
  const title = `${left} to keep today`;
  if (!showStreak) return { title, text: 'One tap each.' };
  return {
    title,
    text: streak.before > 0 ? `Keep one to make it ${inARow(streak.before + 1)}.` : 'The first one starts a new run.',
  };
}

interface TodayHeroProps {
  parts: RingPart[];
  streak: Streak;
  showStreak: boolean;
  /** Things to avoid that nobody has answered yet. */
  open?: number;
  /** Today is a day off, and this is the first day after it, YYYY-MM-DD. */
  backOn?: string;
}

/** How far today is, and how long the run is. */
export function TodayHero({ parts, streak, showStreak, open = 0, backOn }: TodayHeroProps) {
  const { title, text } = backOn
    ? { title: 'Day off', text: `Nothing is owed until ${formatDay(backOn, 'EEEE, MMMM d')}.` }
    : message(parts, streak, showStreak, open);
  return (
    <section aria-label="Today so far" className="flex items-center gap-5">
      <Ring parts={parts} off={Boolean(backOn)} />
      <div className="min-w-0 space-y-2.5">
        <div aria-live="polite">
          <p className="diri-display text-ink">{title}</p>
          <p className="diri-body text-ink-secondary">{text}</p>
        </div>
        {showStreak && streak.best > 0 && (
          <p className="diri-body flex flex-wrap items-center gap-x-1.5 tabular-nums text-ink-secondary">
            <Flame
              className={cn('size-5', streak.current > 0 ? 'fill-status-waiting text-status-waiting' : 'text-ink-muted')}
              strokeWidth={2}
              aria-hidden
            />
            <span className="font-medium text-ink">{streak.current > 0 ? inARow(streak.current) : 'No run yet'}</span>
            <span>best {streak.best}</span>
          </p>
        )}
      </div>
    </section>
  );
}
