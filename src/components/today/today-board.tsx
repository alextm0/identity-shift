'use client';

import { useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { markPromiseAction } from '@/actions/daily-logs';
import { archivePromiseAction, bringBackPromiseAction } from '@/actions/promises';
import { PROMISE_COLORS, type PromiseColor, type PromiseLook } from '@/lib/promise-look';
import { formatDay } from '@/lib/date-utils';
import { playSound, prepareSound } from '@/lib/sound/player';
import { Button } from '@/components/ui/button';
import type { PromiseMarkValue } from '@/lib/validators';
import type { UserSettings } from '@/lib/user-settings';
import { firstDayBack, isDayOff } from '@/use-cases/days-off';
import type { Streak } from '@/use-cases/streaks';
import type { StripDay } from '@/use-cases/today';
import { clock, elapsedMs } from '@/use-cases/timer';
import { byGroup } from '@/use-cases/groups';
import { DayStrip } from './day-strip';
import { FinishDay, type DayLine } from './finish-day';
import { markOf, PromiseCard, stateOf, withMark, type PromiseCardData } from './promise-card';
import { TimerScreen, type TimerSubject } from './timer-screen';
import { TodayHero } from './today-hero';
import { useFocusTimer } from './use-focus-timer';
import { useTodayKeys } from './use-today-keys';

interface TodayBoardProps {
  promises: PromiseCardData[];
  strip: StripDay[];
  streak: Streak;
  /** YYYY-MM-DD */
  day: string;
  settings: UserSettings;
  /** What was written about today. */
  line: DayLine;
  /** What stands under the end of the day, beside the promises on a wide screen. */
  children?: ReactNode;
}

/** A tap shows at once, and stands until the page from the server says the same. */
interface Tap {
  day: string;
  /** Where the card stood before, and after each earlier tap: a page that is behind shows one of these. */
  seen: string[];
  mark: PromiseMarkValue;
  amount?: number;
}

// What happened although it should not have is part of the day too, or the rest would read as "Everything kept"
const countsToday = (card: PromiseCardData) => card.dueToday || card.keptToday || card.brokenToday;
const isDone = (cards: PromiseCardData[]) => cards.some(countsToday) && cards.filter(countsToday).every((c) => c.keptToday);

/** A tap stands while the page from the server has not caught up with it, and no one else changed the card. */
const stands = (tap: Tap | undefined, saved: PromiseCardData, day: string): tap is Tap => tap?.day === day && tap.seen.includes(stateOf(saved));

/** Kept is all of it, also when it was kept without a number. */
const amountDone = (card: PromiseCardData) => (card.keptToday ? Math.max(card.amountToday ?? 0, card.target ?? 0) : card.amountToday ?? 0);

const NOT_SAVED = 'Could not save that. Check your connection and try again.';

const groupLine = (due: PromiseCardData[]) => (due.length ? `${due.filter((c) => c.keptToday).length} of ${due.length}` : '');

/** Today: how far it is, the last days, and each promise with one button to say it was kept. */
export function TodayBoard({ promises, strip, streak, day, settings, line, children }: TodayBoardProps) {
  const [taps, setTaps] = useState<Record<string, Tap>>({});
  const [looks, setLooks] = useState<Record<string, PromiseLook>>({});
  const [burst, setBurst] = useState<{ key: string; colors: PromiseColor[] } | null>(null);

  // Archived here, or archived and brought back. The page from the server may be older or newer than that.
  const [moved, setMoved] = useState<Record<string, { card: PromiseCardData; archivedOn: string | null }>>({});
  const returned = Object.values(moved).filter(({ card, archivedOn }) => !archivedOn && !promises.some((p) => p.key === card.key));
  const known = [...promises, ...returned.map(({ card }) => card)];

  const all = known.map((saved) => {
    const promise = { ...saved, look: looks[saved.key] ?? saved.look };
    const tap = taps[promise.key];
    return stands(tap, promise, day) ? withMark(promise, day, tap.mark, tap.amount) : promise;
  });
  const cards = all.filter((card) => !moved[card.key]?.archivedOn);
  // Archived from today on, it is not owed today any more. With an answer today it is from tomorrow on
  const owing = all.filter((card) => { const { archivedOn } = moved[card.key] ?? {}; return !archivedOn || archivedOn > day; });
  // What was kept today still counts when the promise is archived afterwards
  const wasKept = known.filter((p) => p.keptToday).length;
  const keptElsewhere = Math.max(0, (strip.find((d) => d.isToday)?.kept ?? 0) - wasKept);
  const keptNow = keptElsewhere + all.filter((c) => c.keptToday).length;
  const shown = settings.keptLast ? [...cards].sort((a, b) => Number(a.keptToday) - Number(b.keptToday)) : cards;
  const current = streak.before + (keptNow > 0 ? 1 : 0);
  const shownStrip = strip.map((d) => (d.isToday
    ? { ...d, hasLog: d.hasLog || keptNow > 0, kept: keptNow, due: keptElsewhere + owing.filter(countsToday).length }
    : d));
  const dayOff = isDayOff(settings.daysOff, day);
  const showExperiment = new Set(promises.map((p) => p.sprintName)).size > 1;

  const open = cards.filter((c) => c.kind === 'avoid' && c.owedToday && markOf(c) === 'none');

  // Next.js 16.1 sometimes never shows the page that comes back with a mark, and a refresh does not help.
  // So whatever a mark changes on this screen is worked out here.
  const show = (key: string, mark: PromiseMarkValue, amount?: number) =>
    setTaps((all) => {
      const saved = known.find((p) => p.key === key)!;
      const tap = all[key];
      const seen = stands(tap, saved, day) ? [...tap.seen, stateOf(withMark(saved, day, tap.mark, tap.amount))] : [stateOf(saved)];
      return { ...all, [key]: { day, seen, mark, amount } };
    });
  /** How many taps each card has had: only the answer to the last one has the last word. */
  const sent = useRef<Record<string, number>>({});
  /** The last tap of each card that set a total instead of adding to one. */
  const setAt = useRef<Record<string, number>>({});

  // A tap on the round button, an amount typed by hand, or more on top of a counted promise
  const toggle = async (card: PromiseCardData, change: { amount?: number; add?: number } = {}) => {
    const { add } = change;
    const amount = add === undefined ? change.amount : amountDone(card) + add;
    const mark: PromiseMarkValue = card.kind === 'avoid' ? (card.brokenToday ? 'none' : 'broken')
      : amount !== undefined ? (amount >= card.target! ? 'kept' : 'none')
        : card.keptToday ? 'none' : 'kept';
    const done = amount ?? (card.target ? (mark === 'kept' ? card.target : 0) : undefined);
    const kept = mark === 'kept' && !card.keptToday;
    const finished = kept && isDone(cards.map((c) => (c.key === card.key ? { ...c, keptToday: true } : c)));
    show(card.key, mark, done);
    const turn = (sent.current[card.key] = (sent.current[card.key] ?? 0) + 1);
    if (add === undefined) setAt.current[card.key] = turn;
    if (kept && settings.celebrate) {
      // Its own colour for one promise, every colour when it was the last one
      setBurst({ key: card.key, colors: finished ? PROMISE_COLORS.slice(0, 8) : [card.look.color] });
      navigator.vibrate?.(finished ? [12, 60, 24] : 12);
    }
    if (kept && settings.sounds) playSound('kept');

    let problem = NOT_SAVED;
    try {
      // More is sent as more, not as a total: what is saved may be further than this page knows
      const result = await markPromiseAction({
        promiseId: card.key, date: new Date(`${day}T10:00:00Z`), mark,
        ...(add === undefined ? { amount: change.amount } : { add }),
      });
      if (result.success) {
        const total = result.data?.amount;
        if (add !== undefined && total !== undefined && total !== done && sent.current[card.key] === turn) {
          show(card.key, total >= card.target! ? 'kept' : 'none', total);
        }
        return true;
      }
      problem = result.error;
    } catch {
      // Offline: the same message
    }
    toast.error(problem);
    // A later tap has set a total of its own, which this one is no part of
    if (add !== undefined && (setAt.current[card.key] ?? 0) > turn) return false;
    setTaps((all) => {
      const tap = all[card.key];
      // Only this much is taken off again: other taps may have been saved
      if (add !== undefined && tap?.amount !== undefined) {
        const left = Math.max(0, tap.amount - add);
        return { ...all, [card.key]: { ...tap, amount: left, mark: left >= card.target! ? 'kept' : 'none' } };
      }
      return Object.fromEntries(Object.entries(all).filter(([key]) => key !== card.key));
    });
    return false;
  };

  /** Minutes for a day or a promise that is not on this screen. */
  const addElsewhere = async (promiseId: string, on: string, minutes: number) => {
    let problem = NOT_SAVED;
    try {
      const result = await markPromiseAction({ promiseId, date: new Date(`${on}T10:00:00Z`), mark: 'none', add: minutes });
      if (result.success) {
        toast.success(`Counted ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} for ${formatDay(on, 'MMMM d')}`);
        return true;
      }
      problem = result.error;
    } catch {
      // Offline: the same message
    }
    toast.error(problem);
    return false;
  };

  const move = async (card: PromiseCardData, archived: boolean) => {
    if (archived && timer?.id === card.key) return void toast.error('Stop the timer first.');
    if (archived && ended?.id === card.key) return void toast.error('Save or discard the finished timer first.');
    let problem = NOT_SAVED;
    try {
      const result = await (archived ? archivePromiseAction : bringBackPromiseAction)({ promiseId: card.key });
      if (result.success && result.data) {
        const { archivedOn } = result.data;
        setMoved((others) => ({ ...others, [card.key]: { card, archivedOn } }));
        if (archived) toast('Archived', { action: { label: 'Undo', onClick: () => void move(card, false) } });
        return;
      }
      if (!result.success) problem = result.error;
    } catch {
      // Offline: the same message
    }
    toast.error(problem);
  };

  // The timer: its screen can be hidden while it runs
  const [watched, setWatched] = useState<{ subject: TimerSubject; finished: number | null } | null>(null);
  const [showTimer, setShowTimer] = useState(false);
  const { timer, ended, saving, now, start, pause, resume, stop, retry, discard } = useFocusTimer(
    day,
    (due, minutes) => {
      const card = cards.find((c) => c.key === due.id);
      if (!card) return;
      if (settings.sounds) playSound('timerDone');
      navigator.vibrate?.([30, 80, 30]);
      setWatched({ subject: { label: card.label, color: card.look.color }, finished: minutes });
      setShowTimer(true);
    },
    (due, minutes) => {
      const card = cards.find((c) => c.key === due.id);
      // Started on an earlier day, it counts for that one
      return card?.target && due.day === day ? toggle(card, { add: minutes }) : addElsewhere(due.id, due.day, minutes);
    },
  );
  const timed = timer && cards.find((c) => c.key === timer.id);
  const subject = timed ? { label: timed.label, color: timed.look.color } : watched?.subject;

  const openTimer = (card: PromiseCardData) => {
    // Sound can only be woken by a tap, and the end comes without one
    if (settings.sounds) prepareSound();
    if (ended) {
      toast.error('Save or discard the finished timer first.');
      return;
    }
    if (timer && timer.id !== card.key) {
      toast.error('A timer is already running. Stop it first.');
    } else if (!timer) {
      start(card.key, card.label, card.amountToday ?? 0, card.target!);
    }
    setWatched(null);
    setShowTimer(true);
  };

  // 1 to 9 keep the things to do, in the order they were written, and W goes to the win
  const numbered = cards.filter((c) => c.kind !== 'avoid').slice(0, 9);
  useTodayKeys({
    ...Object.fromEntries(numbered.map((card, i) => [String(i + 1), () => void toggle(card)])),
    w: () => {
      const win = document.querySelector<HTMLInputElement>('[data-win]');
      win?.focus();
      // What is there gets added to, not written in front of
      win?.setSelectionRange(win.value.length, win.value.length);
    },
  });

  return (
    <div className="space-y-8 xl:grid xl:grid-cols-[minmax(0,1fr)_23rem] xl:items-start xl:gap-10 xl:space-y-0">
      <div className="space-y-8">
      <TodayHero
        parts={cards.filter(countsToday).map((c) => ({ id: c.key, color: c.look.color, kept: c.keptToday }))}
        streak={{ before: streak.before, current, best: Math.max(streak.best, current) }}
        showStreak={settings.showStreaks}
        open={open.length}
        backOn={dayOff ? firstDayBack(settings.daysOff, day) : undefined}
      />
      <DayStrip days={shownStrip} />
      {ended && !saving && (
        <div role="status" className="diri-surface-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
          <p className="diri-body wrap-anywhere text-ink">
            {ended.done} {ended.done === 1 ? 'minute' : 'minutes'} on “{cards.find((c) => c.key === ended.id)?.label ?? ended.label ?? 'a promise'}” {ended.done === 1 ? 'is' : 'are'} not saved yet.
          </p>
          <div className="flex gap-2">
            <Button type="button" onClick={retry}>Save</Button>
            <Button type="button" variant="ghost" onClick={discard}>Discard</Button>
          </div>
        </div>
      )}
      <section aria-labelledby="promises-title" className="space-y-3">
        <h2 id="promises-title" className="diri-title text-ink">Promises</h2>
        {byGroup(shown).map(({ name, items }) => (
          <div key={name ?? ''} className="space-y-3">
            {name !== null && (
              <h3 className="diri-subtitle flex items-baseline justify-between pt-1 text-ink">
                <span className="wrap-anywhere">{name}</span>
                <span className="diri-caption tabular-nums text-ink-secondary">{groupLine(items.filter(countsToday))}</span>
              </h3>
            )}
        <ul className="space-y-3">
          {items.map((card) => (
            <PromiseCard
              key={card.key}
              card={card}
              shortcut={numbered.indexOf(card) + 1 || undefined}
              settings={dayOff ? { ...settings, showLapses: false } : settings}
              showExperiment={showExperiment}
              burst={burst?.key === card.key ? burst.colors : null}
              onLook={(look) => setLooks((all) => ({ ...all, [card.key]: look }))}
              onToggle={() => void toggle(card)}
              onArchive={() => move(card, true)}
              onAmount={(amount) => void toggle(card, { amount })}
              onAdd={(add) => void toggle(card, { add })}
              onTimer={() => openTimer(card)}
              timeLeft={timer?.id === card.key ? clock(timer.minutes * 60_000 - elapsedMs(timer, Math.max(now, timer.startedAt))) : undefined}
            />
          ))}
        </ul>
          </div>
        ))}
      </section>
      {subject && (
        <TimerScreen
          open={showTimer}
          onOpenChange={setShowTimer}
          subject={subject}
          timer={timer}
          now={now}
          finished={timer ? null : watched?.finished ?? null}
          unsaved={Boolean(ended) && !saving}
          onPause={pause}
          onResume={() => {
            if (settings.sounds) prepareSound();
            resume();
          }}
          onStop={() => {
            stop();
            setShowTimer(false);
          }}
          onDiscard={() => {
            discard();
            setShowTimer(false);
          }}
        />
      )}
      </div>
      <div className="space-y-8">
      <FinishDay
        key={day}
        day={day}
        saved={line}
        open={open.length}
        unkept={cards.some((c) => c.kind === 'do' && c.dueToday && !c.keptToday)}
        sounds={settings.sounds}
        onFinished={() => open.forEach((card) => show(card.key, 'kept'))}
      />
      {children}
      </div>
    </div>
  );
}
