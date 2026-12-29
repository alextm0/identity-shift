'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { markPromiseAction } from '@/actions/daily-logs';
import type { Tone } from '@/lib/sound/sounds';
import type { PromiseMarkValue } from '@/lib/validators';
import type { DayLine } from '@/use-cases/day-line';
import { FinishDay } from './finish-day';
import { KEEP_TILES, KeepTile } from './keep-tile';
import { NOT_SAVED } from './loose-timer';
import { countsToday, isKept, markOf, withMark, type PromiseCardData } from './promise-card';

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
        <section aria-labelledby="today-asked" className="flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="today-asked" className="diri-title text-ink">Promises</h2>
            {counted.length > 0 && <p className="diri-body tabular-nums text-ink-secondary">{counted.filter(isKept).length} of {counted.length} kept</p>}
          </div>
          <ul className={KEEP_TILES}>
            {cards.map((card) => {
              const kept = isKept(card);
              const happened = card.brokenToday || card.earlier === 'broken';
              const avoid = card.kind === 'avoid';
              return (
                <li key={card.key}>
                  <KeepTile
                    name={card.label}
                    look={card.look}
                    state={happened ? 'slipped' : kept ? 'kept' : 'open'}
                    answer={avoid ? (happened ? 'It happened' : kept ? 'Clean' : 'Clean so far') : undefined}
                    showAnswer
                    aria-pressed={avoid ? happened : card.keptToday}
                    aria-label={`${avoid ? 'It happened' : 'Kept today'}: ${card.label}`}
                    // What happened before it went on in a new experiment is not taken back here
                    disabled={avoid && happened && !card.brokenToday}
                    onClick={() => mark(card, avoid ? (card.brokenToday ? 'none' : 'broken') : card.keptToday ? 'none' : 'kept')}
                  />
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </FinishDay>
  );
}
