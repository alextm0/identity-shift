'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { markPromiseAction } from '@/actions/daily-logs';
import { PROMISE_COLORS, type PromiseColor, type PromiseLook } from '@/lib/promise-look';
import { playSound } from '@/lib/sound/player';
import type { PromiseMarkValue } from '@/lib/validators';
import type { UserSettings } from '@/lib/user-settings';
import { firstDayBack, isDayOff } from '@/use-cases/days-off';
import type { Streak } from '@/use-cases/streaks';
import type { StripDay } from '@/use-cases/today';
import { DayStrip } from './day-strip';
import { FinishDay, type DayLine } from './finish-day';
import { markOf, PromiseCard, stateOf, withMark, type PromiseCardData } from './promise-card';
import { TodayHero } from './today-hero';

interface TodayBoardProps {
  promises: PromiseCardData[];
  strip: StripDay[];
  streak: Streak;
  /** YYYY-MM-DD */
  day: string;
  settings: UserSettings;
  /** What was written about today. */
  line: DayLine;
}

/** A tap shows at once, and stands until the page from the server says the same. */
interface Tap {
  day: string;
  /** Where the card stood when it was tapped. */
  before: string;
  mark: PromiseMarkValue;
  amount?: number;
}

// What happened although it should not have is part of the day too, or the rest would read as "Everything kept"
const countsToday = (card: PromiseCardData) => card.dueToday || card.keptToday || card.brokenToday;
const isDone = (cards: PromiseCardData[]) => cards.some(countsToday) && cards.filter(countsToday).every((c) => c.keptToday);

/** Today: how far it is, the last days, and each promise with one button to say it was kept. */
export function TodayBoard({ promises, strip, streak, day, settings, line }: TodayBoardProps) {
  const [taps, setTaps] = useState<Record<string, Tap>>({});
  const [looks, setLooks] = useState<Record<string, PromiseLook>>({});
  const [burst, setBurst] = useState<{ key: string; colors: PromiseColor[] } | null>(null);

  const cards = promises.map((saved) => {
    const promise = { ...saved, look: looks[saved.key] ?? saved.look };
    const tap = taps[promise.key];
    return tap?.day === day && tap.before === stateOf(promise) ? withMark(promise, day, tap.mark, tap.amount) : promise;
  });
  const keptNow = cards.filter((c) => c.keptToday).length;
  const wasKept = promises.filter((p) => p.keptToday).length;
  const shown = settings.keptLast ? [...cards].sort((a, b) => Number(a.keptToday) - Number(b.keptToday)) : cards;
  const current = streak.before + (keptNow > 0 ? 1 : 0);
  const shownStrip = strip.map((d) => (d.isToday
    ? { ...d, hasLog: d.hasLog || keptNow > 0, kept: d.kept + keptNow - wasKept, due: cards.filter(countsToday).length }
    : d));
  const dayOff = isDayOff(settings.daysOff, day);
  const showExperiment = new Set(promises.map((p) => p.sprintName)).size > 1;

  const open = cards.filter((c) => c.kind === 'avoid' && c.owedToday && markOf(c) === 'none');

  // Next.js 16.1 sometimes never shows the page that comes back with a mark, and a refresh does not help.
  // So whatever a mark changes on this screen is worked out here.
  const show = (key: string, mark: PromiseMarkValue, amount?: number) =>
    setTaps((all) => ({ ...all, [key]: { day, before: stateOf(promises.find((p) => p.key === key)!), mark, amount } }));

  // A tap on the round button, or a new amount for a counted promise
  const toggle = async (card: PromiseCardData, amount?: number) => {
    const mark: PromiseMarkValue = card.kind === 'avoid' ? (card.brokenToday ? 'none' : 'broken')
      : amount !== undefined ? (amount >= card.target! ? 'kept' : 'none')
        : card.keptToday ? 'none' : 'kept';
    const done = amount ?? (card.target ? (mark === 'kept' ? card.target : 0) : undefined);
    const kept = mark === 'kept' && !card.keptToday;
    const finished = kept && isDone(cards.map((c) => (c.key === card.key ? { ...c, keptToday: true } : c)));
    show(card.key, mark, done);
    if (kept && settings.celebrate) {
      // Its own colour for one promise, every colour when it was the last one
      setBurst({ key: card.key, colors: finished ? PROMISE_COLORS.slice(0, 8) : [card.look.color] });
      navigator.vibrate?.(finished ? [12, 60, 24] : 12);
    }
    if (kept && settings.sounds) playSound('kept');

    let problem = 'Could not save that. Check your connection and try again.';
    try {
      const result = await markPromiseAction({ promiseId: card.key, date: new Date(`${day}T10:00:00Z`), mark, amount });
      if (result.success) return;
      problem = result.error;
    } catch {
      // Offline: the same message
    }
    toast.error(problem);
    setTaps((all) => Object.fromEntries(Object.entries(all).filter(([key]) => key !== card.key)));
  };

  return (
    <>
      <TodayHero
        parts={cards.filter(countsToday).map((c) => ({ id: c.key, color: c.look.color, kept: c.keptToday }))}
        streak={{ before: streak.before, current, best: Math.max(streak.best, current) }}
        showStreak={settings.showStreaks}
        open={open.length}
        backOn={dayOff ? firstDayBack(settings.daysOff, day) : undefined}
      />
      <DayStrip days={shownStrip} />
      <section aria-labelledby="promises-title" className="space-y-3">
        <h2 id="promises-title" className="diri-title text-ink">Promises</h2>
        <ul className="space-y-3">
          {shown.map((card) => (
            <PromiseCard
              key={card.key}
              card={card}
              settings={dayOff ? { ...settings, showLapses: false } : settings}
              showExperiment={showExperiment}
              burst={burst?.key === card.key ? burst.colors : null}
              onLook={(look) => setLooks((all) => ({ ...all, [card.key]: look }))}
              onToggle={() => toggle(card)}
              onAmount={(amount) => toggle(card, amount)}
            />
          ))}
        </ul>
      </section>
      <FinishDay
        key={day}
        day={day}
        saved={line}
        open={open.length}
        sounds={settings.sounds}
        onFinished={() => open.forEach((card) => show(card.key, 'kept'))}
      />
    </>
  );
}
