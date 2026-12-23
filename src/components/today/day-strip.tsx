import Link from 'next/link';
import { format } from 'date-fns';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { StripDay } from '@/use-cases/today';

const SIZE = 40;
const STROKE = 3;
const RADIUS = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * RADIUS;

function stateOf({ hasLog, kept, due, off }: StripDay) {
  if (kept > 0) return `${kept} of ${due} kept`;
  if (off) return 'day off';
  return hasLog ? 'logged, nothing kept' : 'not logged';
}

/** The last days at a glance. The ring closes as more of the day is kept, and a full day is filled in. */
export function DayStrip({ days }: { days: StripDay[] }) {
  return (
    <nav aria-label={`Last ${days.length} days`}>
      <ol className="grid grid-cols-7">
        {days.map((day) => {
          const date = new Date(`${day.key}T00:00:00`);
          const share = day.due > 0 ? Math.min(1, day.kept / day.due) : 0;
          return (
            <li key={day.key}>
              <Link
                href={`/dashboard/daily?date=${day.key}`}
                aria-label={`${format(date, 'EEEE, MMMM d')}: ${stateOf(day)}`}
                aria-current={day.isToday ? 'date' : undefined}
                prefetch={false}
                className="diri-focus group flex flex-col items-center gap-1.5 rounded-xl py-1.5"
              >
                <span className={cn('diri-micro', day.isToday ? 'font-medium text-ink' : 'text-ink-secondary')}>
                  {day.isToday ? 'Today' : format(date, 'EEE')}
                </span>
                <span
                  className={cn(
                    'relative flex size-10 items-center justify-center rounded-full transition-colors duration-180',
                    share === 1 ? 'bg-status-active text-status-active-fg' : 'text-ink group-hover:bg-fill-hover',
                    day.hasLog && day.kept === 0 && 'bg-fill-active'
                  )}
                >
                  {share < 1 && (
                    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0 -rotate-90" fill="none" strokeWidth={STROKE} aria-hidden>
                      <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} className={day.isToday ? 'stroke-ink-muted' : 'stroke-fill-active'} />
                      {share > 0 && (
                        <circle
                          cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} strokeLinecap="round"
                          strokeDasharray={`${share * LENGTH} ${LENGTH}`}
                          className="stroke-status-active transition-[stroke-dasharray] duration-280 ease-diri"
                        />
                      )}
                    </svg>
                  )}
                  {share === 1
                    ? <Check className="size-5" strokeWidth={3} aria-hidden />
                    : <span className="diri-body tabular-nums">{format(date, 'd')}</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
