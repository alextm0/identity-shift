'use client';

import { useEffect, useState } from 'react';
import { format, subHours } from 'date-fns';
import { useDayStart } from '@/components/layout/person-now';
import { Button } from '@/components/ui/button';

const RELOADED = 'identity-shift.new-day';

/**
 * An app that stays on a phone or a laptop still shows yesterday the next morning, and a tap would mark yesterday.
 * So when the person's day has moved on, Today is loaded again. Not while something is being written, and only once
 * for a day, so that a browser and a server that disagree about it cannot go round and round.
 */
export function NewDay({ day }: { /** The day Today was drawn for, YYYY-MM-DD */ day: string }) {
  const startsAt = useDayStart();
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    const check = () => {
      if (document.visibilityState === 'hidden') return;
      const today = format(subHours(new Date(), startsAt), 'yyyy-MM-dd');
      if (today <= day) return;
      const busy = document.querySelector('[data-unsaved="true"]') || document.activeElement?.matches('input, textarea');
      try {
        if (!busy && navigator.onLine && sessionStorage.getItem(RELOADED) !== today) {
          sessionStorage.setItem(RELOADED, today);
          window.location.reload();
          return;
        }
      } catch {
        // Storage is blocked: ask instead
      }
      setWaiting(true);
    };
    const first = setTimeout(check, 0);
    const every = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', check);
    return () => {
      clearTimeout(first);
      clearInterval(every);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', check);
    };
  }, [day, startsAt]);

  if (!waiting) return null;
  return (
    <div role="status" className="diri-surface-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
      <p className="diri-body text-ink">It is a new day. This page is still the one before.</p>
      <Button type="button" onClick={() => window.location.reload()}>Show today</Button>
    </div>
  );
}
