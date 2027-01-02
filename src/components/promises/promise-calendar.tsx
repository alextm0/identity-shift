'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { PromiseDay } from '@/use-cases/promise-days';

/** More than five weeks of days are folded away until they are asked for. */
const RECENT = 35;

const WORDS: Record<PromiseDay['state'], string> = {
  kept: 'kept', missed: 'missed', unknown: 'not logged', today: 'today', off: 'not owed', future: 'to come',
};

const LOOKS: Record<PromiseDay['state'], string> = {
  kept: 'bg-hue-fill text-white',
  missed: 'border border-ink-muted text-ink-secondary',
  unknown: 'border border-dashed border-ink-muted/70 text-ink-secondary',
  today: 'border-2 border-hue text-ink',
  off: 'bg-fill-active text-ink-secondary',
  future: 'text-ink-muted',
};

const local = (key: string) => new Date(`${key}T00:00:00`);

interface PromiseCalendarProps {
  days: PromiseDay[];
  /** The days that have a comment, YYYY-MM-DD. */
  commented: Set<string>;
  selected?: string;
  /** Without it the days are only shown. */
  onSelect?: (key: string) => void;
}

/** The days of one promise, Monday first. Where a day can be chosen, a tap picks the one to read or write about. */
export function PromiseCalendar({ days, commented, selected, onSelect }: PromiseCalendarProps) {
  const [all, setAll] = useState(false);
  // Weeks that are all still to come only take room
  const after = days.findIndex((d) => d.state === 'future' && local(d.key).getDay() === 1);
  const past = after < 0 ? days : days.slice(0, after);
  const shown = all ? past : past.slice(-RECENT);
  if (shown.length === 0) return null;
  const offset = (local(shown[0].key).getDay() + 6) % 7;

  return (
    <div>
      <div aria-hidden className="grid grid-cols-7">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((letter, i) => (
          <span key={i} className="diri-micro text-center text-ink-muted">{letter}</span>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {Array.from({ length: offset }, (_, i) => <span key={`before-${i}`} />)}
        {shown.map(({ key, state }) => {
          const Day = onSelect ? 'button' : 'span';
          return (
          <Day
            key={key}
            {...(onSelect ? { type: 'button' as const, disabled: state === 'future', 'aria-pressed': key === selected, onClick: () => onSelect(key) } : { role: 'img' })}
            aria-label={`${format(local(key), 'EEEE, MMMM d')}: ${WORDS[state]}${commented.has(key) ? ', with a comment' : ''}`}
            className="diri-focus group relative flex h-12 items-center justify-center rounded-lg"
          >
            <span
              className={cn(
                'diri-caption flex size-9 items-center justify-center rounded-full tabular-nums transition-[scale,box-shadow] duration-140 ease-diri group-active:scale-90',
                LOOKS[state],
                key === selected && 'ring-2 ring-ink ring-offset-2 ring-offset-surface-5',
              )}
            >
              {local(key).getDate()}
            </span>
            {commented.has(key) && <span className="absolute bottom-0 size-1.5 rounded-full bg-ink" />}
          </Day>
          );
        })}
      </div>
      {!all && past.length > RECENT && (
        <Button type="button" variant="outline" onClick={() => setAll(true)} className="mt-2">
          Show all {past.length} days
        </Button>
      )}
    </div>
  );
}
