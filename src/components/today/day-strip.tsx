'use client';

import Link from 'next/link';
import { useWidgets } from '@/components/look/look-provider';
import { format } from 'date-fns';
import { Check } from 'lucide-react';
import { DayRing } from '@/components/days/day-ring';
import { cn } from '@/lib/utils';
import type { StripDay } from '@/use-cases/today';

function stateOf({ hasLog, kept, due, off }: StripDay) {
  if (kept > 0) return `${kept} of ${due} kept`;
  if (off) return 'day off';
  return hasLog ? 'logged, nothing kept' : 'not logged';
}

/** The last days at a glance. */
export function DayStrip({ days }: { days: StripDay[] }) {
  const widgets = useWidgets();
  return (
    <nav aria-label={`Last ${days.length} days`} className={widgets ? 'diri-surface-2 rounded-2xl px-2 py-2' : undefined}>
      <ol className="grid grid-cols-7">
        {days.map((day) => {
          const date = new Date(`${day.key}T00:00:00`);
          // Days from before the person began hold their place and say nothing
          if (day.before) {
            return (
              <li key={day.key} className="flex flex-col items-center gap-1.5 py-1.5">
                <span aria-hidden className="diri-micro text-ink-muted">{format(date, 'EEE')}</span>
                <span aria-hidden className="diri-caption flex size-10 items-center justify-center tabular-nums text-ink-muted">{format(date, 'd')}</span>
              </li>
            );
          }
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
                <DayRing kept={day.kept} due={day.due} isToday={day.isToday} written={day.hasLog}>
                  {day.due > 0 && day.kept >= day.due ? <Check className="size-5" strokeWidth={3} aria-hidden /> : format(date, 'd')}
                </DayRing>
                {widgets && (
                  <span aria-hidden className="diri-micro tabular-nums text-ink-secondary">{day.due > 0 ? `${day.kept}/${day.due}` : '–'}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
