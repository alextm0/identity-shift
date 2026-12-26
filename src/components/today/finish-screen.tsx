'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { markPromiseAction } from '@/actions/daily-logs';
import type { Tone } from '@/lib/sound/sounds';
import type { PromiseMarkValue } from '@/lib/validators';
import { cn } from '@/lib/utils';
import type { DayLine } from '@/use-cases/day-line';
import { Button } from '@/components/ui/button';
import { FinishDay } from './finish-day';
import { NOT_SAVED } from './loose-timer';
import { countsToday, isKept, markOf, withMark, type PromiseCardData } from './promise-card';
import { PromiseIcon } from './promise-icon';

interface FinishScreenProps {
  promises: PromiseCardData[];
  /** YYYY-MM-DD */
  day: string;
  /** "Wednesday, December 23" */
  dateName: string;
  line: DayLine;
  /** What is heard when the day is finished. */
  tone?: Tone;
}

/** The end of the day on its own screen: what today asked, then how it was. */
export function FinishScreen({ promises, day, dateName, line, tone = 'none' }: FinishScreenProps) {
  const router = useRouter();
  // Something to avoid that nobody has answered is owed and not yet counted, and this is where it gets answered
  const [cards, setCards] = useState(() => promises.filter((c) => countsToday(c) || (c.kind === 'avoid' && c.owedToday)));
  const counted = cards.filter(countsToday);
  const open = cards.filter((c) => c.kind === 'avoid' && c.owedToday && markOf(c) === 'none').length;

  const mark = async (card: PromiseCardData, value: PromiseMarkValue) => {
    const amount = card.target && value !== 'broken' ? (value === 'kept' ? card.target : 0) : undefined;
    setCards((all) => all.map((c) => (c.key === card.key ? withMark(c, day, value, amount) : c)));
    let problem = NOT_SAVED;
    try {
      const result = await markPromiseAction({ promiseId: card.key, date: new Date(`${day}T10:00:00Z`), mark: value });
      if (result.success) return;
      problem = result.error;
    } catch {
      // Offline: the same message
    }
    toast.error(problem);
    setCards((all) => all.map((c) => (c.key === card.key ? card : c)));
  };

  return (
    <FinishDay
      day={day}
      saved={line}
      open={open}
      unkept={cards.some((c) => c.kind === 'do' && c.dueToday && !c.keptToday)}
      tone={tone}
      dateName={dateName}
      onFinished={() => {
        router.push('/dashboard');
        router.refresh();
      }}
    >
      {cards.length > 0 && (
        <section aria-labelledby="today-asked" className="space-y-2">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="today-asked" className="diri-body text-ink">Today</h2>
            {counted.length > 0 && <p className="diri-caption tabular-nums text-ink-secondary">{counted.filter(isKept).length} of {counted.length} kept</p>}
          </div>
          <ul className="diri-surface-2 divide-y divide-border rounded-2xl">
            {cards.map((card) => {
              const kept = isKept(card);
              const happened = card.brokenToday || card.earlier === 'broken';
              return (
                <li key={card.key} data-hue={card.look.color} className="flex items-center gap-3 px-3 py-2.5">
                  <span aria-hidden className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', kept ? 'bg-hue-fill text-white' : 'bg-hue/18 text-hue')}>
                    <PromiseIcon name={card.look.icon} className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="diri-body block wrap-anywhere text-ink">{card.label}</span>
                    {card.kind === 'avoid' && (
                      <span className={cn('diri-caption block', happened ? 'text-status-waiting-ink' : 'text-ink-secondary')}>
                        {happened ? 'It happened' : kept ? 'Clean' : 'Clean so far'}
                      </span>
                    )}
                  </span>
                  {card.kind === 'avoid' ? (
                    (card.brokenToday || !happened) && (
                      <Button
                        type="button"
                        variant="outline"
                        aria-label={`${card.brokenToday ? 'Take it back' : 'It happened'}: ${card.label}`}
                        onClick={() => mark(card, card.brokenToday ? 'none' : 'broken')}
                        className="h-11 shrink-0 rounded-full"
                      >
                        {card.brokenToday ? 'Take it back' : 'It happened'}
                      </Button>
                    )
                  ) : (
                    <button
                      type="button"
                      aria-pressed={card.keptToday}
                      aria-label={`Kept today: ${card.label}`}
                      onClick={() => mark(card, card.keptToday ? 'none' : 'kept')}
                      className={cn(
                        'diri-focus flex size-11 shrink-0 items-center justify-center rounded-full border-2 transition-[background-color,border-color,scale] duration-140 ease-diri active:scale-[0.92]',
                        kept ? 'border-transparent bg-hue-fill text-white' : 'border-hue text-ink hover:bg-hue/18'
                      )}
                    >
                      {kept ? <Check className="size-5" strokeWidth={3} aria-hidden /> : <Plus className="size-5" strokeWidth={2} aria-hidden />}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </FinishDay>
  );
}
