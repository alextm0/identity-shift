import Link from 'next/link';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

export interface StripDay {
  date: Date;
  isToday: boolean;
  hasLog: boolean;
}

/** The record at a glance: one square per day, filled when that day was logged. */
export function DayStrip({ days }: { days: StripDay[] }) {
  const logged = days.filter((d) => d.hasLog).length;

  return (
    <section aria-labelledby="strip-title" className="space-y-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="strip-title" className="text-[1.0625rem] font-semibold text-white">Last {days.length} days</h2>
        <p className="text-[0.9375rem] tabular-nums text-white/65">{logged} logged</p>
      </div>
      <ol className="grid grid-cols-7 gap-1.5">
        {days.map((day) => (
          <li key={format(day.date, 'yyyy-MM-dd')}>
            <Link
              href={`/dashboard/daily?date=${format(day.date, 'yyyy-MM-dd')}`}
              aria-label={`${format(day.date, 'EEEE, MMMM d')}: ${day.hasLog ? 'logged' : 'not logged'}`}
              className={cn(
                'flex h-12 flex-col items-center justify-center rounded-lg border text-xs leading-tight tabular-nums transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-violet',
                day.hasLog
                  ? 'border-action-emerald bg-action-emerald font-semibold text-[#09090b]'
                  : 'border-white/10 text-white/65 hover:bg-white/5',
                day.isToday && !day.hasLog && 'border-dashed border-white/60 text-white'
              )}
            >
              <span>{format(day.date, 'EEE')}</span>
              <span className="text-[0.9375rem]">{format(day.date, 'd')}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
