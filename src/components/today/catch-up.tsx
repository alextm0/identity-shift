'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { ChevronUp, X } from 'lucide-react';
import { toast } from 'sonner';
import { markPromiseAction } from '@/actions/daily-logs';
import { Button } from '@/components/ui/button';
import type { PromiseMarkValue } from '@/lib/validators';
import { cn } from '@/lib/utils';

export interface AwayDay {
  /** YYYY-MM-DD */
  key: string;
  promises: { id: string; text: string; kind: string }[];
}

/** Where the browser keeps the day on which the card was put away, and the name of the event that says so. */
const SEEN = 'identity-shift.caught-up';
const subscribe = (listener: () => void) => {
  window.addEventListener(SEEN, listener);
  return () => window.removeEventListener(SEEN, listener);
};
const readSeen = () => {
  try {
    return localStorage.getItem(SEEN);
  } catch {
    return null; // private mode
  }
};

const dayName = (key: string) => format(new Date(`${key}T00:00:00`), 'EEEE, MMMM d');

const ANSWERS: Record<string, { mark: PromiseMarkValue; label: string }[]> = {
  do: [{ mark: 'kept', label: 'Kept' }],
  avoid: [{ mark: 'kept', label: 'Clean' }, { mark: 'broken', label: 'It happened' }],
};

/** One day that was left empty, with its promises to fill in from memory. */
function DayFill({ day }: { day: AwayDay }) {
  const [marks, setMarks] = useState<Record<string, PromiseMarkValue>>({});

  const answer = async (id: string, mark: PromiseMarkValue) => {
    const before = marks[id] ?? 'none';
    setMarks((all) => ({ ...all, [id]: mark }));
    let problem = 'Could not save that. Check your connection and try again.';
    try {
      const result = await markPromiseAction({ promiseId: id, date: new Date(`${day.key}T10:00:00Z`), mark });
      if (result.success) return;
      problem = result.error;
    } catch {
      // Offline: the same message
    }
    toast.error(problem);
    setMarks((all) => ({ ...all, [id]: before }));
  };

  return (
    <li className="space-y-1 py-3">
      <Link href={`/dashboard/daily?date=${day.key}`} prefetch={false} className="diri-body inline-flex min-h-11 items-center text-ink underline-offset-4 hover:underline">
        {dayName(day.key)}
      </Link>
      <ul className="space-y-1">
        {day.promises.map((promise) => (
          <li key={promise.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <span className="diri-body min-w-0 flex-1 wrap-anywhere text-ink-secondary">{promise.text}</span>
            <span className="flex gap-1.5">
              {(ANSWERS[promise.kind] ?? ANSWERS.do).map(({ mark, label }) => {
                const chosen = marks[promise.id] === mark;
                return (
                  <button
                    key={mark}
                    type="button"
                    aria-pressed={chosen}
                    aria-label={`${label}, ${dayName(day.key)}: ${promise.text}`}
                    onClick={() => answer(promise.id, chosen ? 'none' : mark)}
                    className={cn(
                      'diri-body diri-focus h-11 rounded-full border px-4 transition-colors duration-140',
                      !chosen ? 'border-border-strong text-ink hover:bg-fill-hover'
                        : mark === 'kept' ? 'border-transparent bg-status-active text-status-active-fg' : 'border-ink-muted bg-fill-active text-ink'
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </span>
          </li>
        ))}
      </ul>
    </li>
  );
}

/** After some empty days: fill in what is remembered, or go on. What stays empty counts as missed. */
export function CatchUp({ days: fromServer, today }: { days: AwayDay[]; today: string }) {
  // The list stays while it is being filled in, although the server no longer counts those days as empty
  const [days] = useState(fromServer);
  const [filling, setFilling] = useState(false);
  // Once opened, the list stays on the page when closed, so that what was answered is still marked
  const [opened, setOpened] = useState(false);
  const seen = useSyncExternalStore(subscribe, readSeen, () => today);

  if (days.length === 0 || seen === today) return null;

  const goOn = () => {
    try {
      localStorage.setItem(SEEN, today);
    } catch {
      // Private mode: it asks again next time
    }
    window.dispatchEvent(new Event(SEEN));
  };

  const empty = days.length === 1 ? `${format(new Date(`${days[0].key}T00:00:00`), 'EEEE')} has`
    : days.length === 7 ? 'The last seven days have' : `${days.length} days have`;

  // One row until they want to fill it in, so that today's promises stay near the top
  return (
    <section aria-labelledby="away-title" className="diri-surface-2 rounded-2xl p-4">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h2 id="away-title" className="diri-body font-medium text-ink">Welcome back</h2>
          <p className="diri-caption text-ink-secondary">{empty} nothing written.</p>
        </div>
        {filling ? (
          // Closes the list without putting the card away
          <Button type="button" variant="ghost" size="icon" aria-label="Close" onClick={() => setFilling(false)}>
            <ChevronUp className="size-5" strokeWidth={1.75} aria-hidden />
          </Button>
        ) : (
          <>
            <Button type="button" variant="outline" onClick={() => { setOpened(true); setFilling(true); }}>Fill in</Button>
            <Button type="button" variant="ghost" size="icon" aria-label="Go on from today" onClick={goOn}>
              <X className="size-5" strokeWidth={1.75} aria-hidden />
            </Button>
          </>
        )}
      </div>
      {opened && (
        <div hidden={!filling}>
          <p className="diri-caption mt-2 text-ink-secondary">What you owed then counts as missed until you fill it in.</p>
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {[...days].reverse().map((day) => <DayFill key={day.key} day={day} />)}
          </ul>
          <Button type="button" size="lg" onClick={goOn} className="mt-4 w-full sm:w-auto">Done</Button>
        </div>
      )}
    </section>
  );
}
