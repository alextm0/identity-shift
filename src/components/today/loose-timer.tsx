'use client';

import { toast } from 'sonner';
import { markPromiseAction } from '@/actions/daily-logs';
import { Button } from '@/components/ui/button';
import { formatDay } from '@/lib/date-utils';
import { clock, elapsedMs, type FocusTimer } from '@/use-cases/timer';
import { useFocusTimer } from './use-focus-timer';

export const NOT_SAVED = 'Could not save that. Check your connection and try again.';

/** Adds minutes to a day or a promise that is not on this screen. */
export async function addMinutes(promiseId: string, on: string, minutes: number): Promise<boolean> {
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
}

interface TimerNoticeProps {
  /** One that has ended and is not saved. */
  ended: FocusTimer | null;
  /** One that still runs, for a promise that has no card here. */
  running: FocusTimer | null;
  now: number;
  /** The words of its promise, when they are newer than the ones the timer knows. */
  label?: string;
  onSave: () => void;
  onStop: () => void;
  onDiscard: () => void;
}

/** What there is to say about a timer outside its own screen. */
export function TimerNotice({ ended, running, now, label, onSave, onStop, onDiscard }: TimerNoticeProps) {
  const timer = ended ?? running;
  if (!timer) return null;
  const name = label ?? timer.label ?? 'a promise';
  const left = clock(timer.minutes * 60_000 - elapsedMs(timer, Math.max(now, timer.startedAt)));
  return (
    <div role={ended ? 'status' : undefined} className="diri-surface-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
      <p className="diri-body wrap-anywhere tabular-nums text-ink">
        {ended
          ? `${ended.done} ${ended.done === 1 ? 'minute' : 'minutes'} on “${name}” ${ended.done === 1 ? 'is' : 'are'} not saved yet.`
          : `The timer for “${name}” ${timer.pausedAt === null ? 'is running' : 'is paused'}, ${left} left.`}
      </p>
      <div className="flex gap-2">
        <Button type="button" onClick={ended ? onSave : onStop}>{ended ? 'Save' : 'Stop and save'}</Button>
        <Button type="button" variant="ghost" onClick={onDiscard}>Discard</Button>
      </div>
    </div>
  );
}

/** The timer on a Today without promises: one that was started on the last day of an experiment is still saved. */
export function LooseTimer({ day }: { /** The person's own day, YYYY-MM-DD */ day: string }) {
  const { timer, ended, saving, now, stop, retry, discard } = useFocusTimer(day, () => {}, (due, minutes) => addMinutes(due.id, due.day, minutes));
  return <TimerNotice ended={saving ? null : ended} running={timer} now={now} onSave={retry} onStop={stop} onDiscard={discard} />;
}
