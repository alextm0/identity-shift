import Link from 'next/link';
import { format } from 'date-fns';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface StripDay {
  date: Date;
  isToday: boolean;
  hasLog: boolean;
}

/** The record at a glance: one square per day, ticked when that day was logged. */
export function DayStrip({ days }: { days: StripDay[] }) {
  const logged = days.filter((d) => d.hasLog).length;

  return (
    <section aria-labelledby="strip-title" className="space-y-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="strip-title" className="diri-title text-ink">Last {days.length} days</h2>
        <p className="diri-caption tabular-nums text-ink-secondary">{logged} logged</p>
      </div>
      <ol className="grid grid-cols-7 gap-1.5">
        {days.map((day) => (
          <li key={format(day.date, 'yyyy-MM-dd')}>
            <Link
              href={`/dashboard/daily?date=${format(day.date, 'yyyy-MM-dd')}`}
              aria-label={`${format(day.date, 'EEEE, MMMM d')}: ${day.hasLog ? 'logged' : 'not logged'}`}
              aria-current={day.isToday ? 'date' : undefined}
              prefetch={false}
              className={cn(
                'diri-focus flex h-16 flex-col items-center justify-center rounded-lg border tabular-nums transition-colors duration-140',
                day.hasLog
                  ? 'border-transparent bg-status-active/14 text-ink hover:bg-status-active/22'
                  : 'border-border text-ink-muted hover:bg-fill-hover',
                day.isToday && !day.hasLog && 'border-dashed border-ink-muted text-ink'
              )}
            >
              <span className="diri-micro text-ink-secondary">{format(day.date, 'EEE')}</span>
              <span className="diri-body leading-5">{format(day.date, 'd')}</span>
              <span className="flex h-3 items-center">
                {day.hasLog && <Check className="size-3 text-status-active-ink" strokeWidth={3} aria-hidden />}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
