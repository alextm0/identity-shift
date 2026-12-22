'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { markPromiseAction } from '@/actions/daily-logs';
import type { PromiseDay } from '@/use-cases/promise-days';
import { cn } from '@/lib/utils';
import { PromiseDays } from './promise-days';

export interface PromiseCard {
  key: string;
  label: string;
  /** "Every day", "3 times a week" */
  howOften: string;
  unitsThisWeek: number;
  weeklyTarget: number;
  isComplete: boolean;
  days: PromiseDay[];
  keptToday: boolean;
  /** False for a weekly promise and on a weekday it skips. */
  owedToday: boolean;
  lastKept: { days: number; ever: boolean };
  sprintName?: string;
  /** The goal of the year it serves. */
  yearGoal?: string;
}

/** A promise owed every day is worth a word after two days. One with free days gets a week. */
function lapse({ lastKept, keptToday, owedToday }: PromiseCard) {
  if (keptToday || lastKept.days < (owedToday ? 2 : 7)) return null;
  return lastKept.ever ? `Last kept ${lastKept.days} days ago` : 'Not kept yet';
}

/** What the card shows between the tap and the answer of the server. */
function withMark(card: PromiseCard, day: string, kept: boolean): PromiseCard {
  if (card.keptToday === kept) return card;
  const unitsThisWeek = card.unitsThisWeek + (kept ? 1 : -1);
  return {
    ...card,
    keptToday: kept,
    unitsThisWeek,
    isComplete: unitsThisWeek >= card.weeklyTarget,
    days: card.days.map((d) => (d.key === day ? { ...d, state: kept ? 'kept' : 'today' } : d)),
  };
}

function Card({ promise, day, showExperiment }: { promise: PromiseCard; day: string; showExperiment: boolean }) {
  const router = useRouter();
  // The tap shows at once, and stands until the refreshed page says what is saved
  const [tap, setTap] = useState<{ day: string; before: boolean; kept: boolean } | null>(null);
  const card = tap?.day === day && tap.before === promise.keptToday ? withMark(promise, day, tap.kept) : promise;
  const note = lapse(card);

  const toggle = async () => {
    const kept = !card.keptToday;
    setTap({ day, before: promise.keptToday, kept });
    try {
      const result = await markPromiseAction({ promiseId: card.key, date: new Date(`${day}T10:00:00Z`), completed: kept });
      if (result.success) {
        // The strip and the log card change too, and the page an action sends back is not always shown
        router.refresh();
        return;
      }
      toast.error(result.error);
    } catch {
      toast.error('Could not save that. Check your connection and try again.');
    }
    setTap(null);
  };

  return (
    <li className="diri-surface-2 space-y-3.5 rounded-2xl p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="diri-title wrap-anywhere text-ink">{card.label}</h3>
          <p className="diri-caption mt-0.5 tabular-nums text-ink-secondary">
            {card.howOften},{' '}
            <span className={cn(card.isComplete && 'text-status-active-ink')}>
              {card.unitsThisWeek} of {card.weeklyTarget} this week
            </span>
          </p>
          {note && <p className="diri-caption tabular-nums text-status-waiting-ink">{note}</p>}
          {card.yearGoal && <p className="diri-caption wrap-anywhere text-ink-secondary">For: {card.yearGoal}</p>}
          {showExperiment && <p className="diri-caption wrap-anywhere text-ink-secondary">{card.sprintName}</p>}
        </div>
        <button
          type="button"
          aria-pressed={card.keptToday}
          aria-label={`Kept today: ${card.label}`}
          onClick={toggle}
          className={cn(
            'diri-focus flex size-12 shrink-0 items-center justify-center rounded-full border-2 transition-[background-color,border-color,scale] duration-140 ease-diri active:scale-[0.97]',
            card.keptToday
              ? 'border-transparent bg-status-active text-status-active-fg'
              : 'border-ink-muted text-ink hover:bg-fill-hover'
          )}
        >
          {card.keptToday
            ? <Check className="size-6" strokeWidth={2.5} aria-hidden />
            : <Plus className="size-6" strokeWidth={2} aria-hidden />}
        </button>
      </div>
      <PromiseDays label={card.label} days={card.days} />
    </li>
  );
}

/** Each promise, its own record, and one button to say it was kept today. */
export function PromiseCards({ promises, day }: { promises: PromiseCard[]; day: string }) {
  const showExperiment = new Set(promises.map((p) => p.sprintName)).size > 1;

  return (
    <section aria-labelledby="promises-title" className="space-y-3">
      <h2 id="promises-title" className="diri-title text-ink">Promises</h2>
      <ul className="space-y-3">
        {promises.map((promise) => (
          <Card key={promise.key} promise={promise} day={day} showExperiment={showExperiment} />
        ))}
      </ul>
    </section>
  );
}
