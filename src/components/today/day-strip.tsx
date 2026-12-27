import Link from 'next/link';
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
  return (
    <nav aria-label={`Last ${days.length} days`}>
      <ol className="grid grid-cols-7">
        {days.map((day) => {
          const date = new Date(`${day.key}T00:00:00`);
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
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
