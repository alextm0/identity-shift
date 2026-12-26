'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { subHours } from 'date-fns';
import { Check, ChevronRight, MoonStar } from 'lucide-react';
import { useDayStart, usePersonNow } from '@/components/layout/person-now';
import { isEvening } from '@/use-cases/evening';

/** Asks again each minute and when the app comes back, so that an evening does not wait for a reload. */
const everyMinute = (changed: () => void) => {
  const timer = setInterval(changed, 60_000);
  document.addEventListener('visibilitychange', changed);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', changed);
  };
};

function useEvening(from: number) {
  const startsAt = useDayStart();
  const drawn = usePersonNow();
  return useSyncExternalStore(
    everyMinute,
    () => isEvening(subHours(new Date(), startsAt), startsAt, from),
    () => isEvening(drawn, startsAt, from),
  );
}

interface FinishEntryProps {
  /** The hour from which the day can be closed, as chosen in Settings. */
  finishFrom: number;
  finished: boolean;
  /** Things to avoid that nobody has answered yet. */
  open?: number;
}

/** The end of the day is not on Today until its time. Then one card leads to it. */
export function FinishEntry({ finishFrom, finished, open = 0 }: FinishEntryProps) {
  const evening = useEvening(finishFrom);
  if (finished) {
    return (
      <Link href="/dashboard/finish" className="diri-surface-2 diri-focus flex min-h-14 items-center gap-3 rounded-2xl px-4 py-2 transition-colors duration-140 hover:bg-fill-hover">
        <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-status-active text-status-active-fg">
          <Check className="size-4" strokeWidth={3} />
        </span>
        <span className="diri-body min-w-0 flex-1 text-ink">Today is finished</span>
        <span className="diri-caption text-ink-secondary">Change</span>
        <ChevronRight className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden />
      </Link>
    );
  }
  if (!evening) return null;
  return (
    <Link href="/dashboard/finish" className="diri-surface-2 diri-focus flex items-center gap-4 rounded-2xl p-4 transition-[background-color,scale] duration-140 ease-diri hover:bg-fill-hover active:scale-[0.98]">
      <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
        <MoonStar className="size-6" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="diri-title block text-ink">Finish the day</span>
        <span className="diri-caption block text-ink-secondary">{open > 0 ? 'Also counts what you avoided as clean' : 'Energy, your win and one line'}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden />
    </Link>
  );
}
