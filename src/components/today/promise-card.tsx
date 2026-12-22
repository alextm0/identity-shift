'use client';

import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Flame, Plus } from 'lucide-react';
import { SPRING_MODAL_OPEN, SPRING_SHEET } from '@/lib/motion/springs';
import type { PromiseColor, PromiseLook } from '@/lib/promise-look';
import type { UserSettings } from '@/lib/user-settings';
import { cn } from '@/lib/utils';
import type { PromiseDay } from '@/use-cases/promise-days';
import type { Streak } from '@/use-cases/streaks';
import { Burst } from './burst';
import { PromiseDays, PromiseWeek } from './promise-days';
import { PromiseIcon } from './promise-icon';
import { PromiseLookDialog } from './promise-look-dialog';

export interface PromiseCardData {
  key: string;
  label: string;
  look: PromiseLook;
  /** "Every day", "3 times a week" */
  howOften: string;
  unitsThisWeek: number;
  weeklyTarget: number;
  isComplete: boolean;
  days: PromiseDay[];
  /** Monday to Sunday */
  week: PromiseDay[];
  streak: Streak & { unit: 'day' | 'week' };
  keptToday: boolean;
  /** False for a weekly promise and on a weekday it skips. */
  owedToday: boolean;
  /** Owed, or a weekly promise that needs today to still make the week. */
  dueToday: boolean;
  lastKept: { days: number; ever: boolean };
  sprintName?: string;
  /** The goal of the year it serves. */
  yearGoal?: string;
}

/** A promise owed every day is worth a word after two days. One with free days gets a week. */
function lapse({ lastKept, keptToday, owedToday }: PromiseCardData) {
  if (keptToday || lastKept.days < (owedToday ? 2 : 7)) return null;
  return lastKept.ever ? `Last kept ${lastKept.days} days ago` : 'Not kept yet';
}

/** What the card shows between the tap and the answer of the server. */
export function withMark(card: PromiseCardData, day: string, kept: boolean): PromiseCardData {
  if (card.keptToday === kept) return card;
  const unitsThisWeek = card.unitsThisWeek + (kept ? 1 : -1);
  const isComplete = unitsThisWeek >= card.weeklyTarget;
  const { before, unit } = card.streak;
  const current = before + ((unit === 'day' ? kept : isComplete) ? 1 : 0);
  const mark = (days: PromiseDay[]) => days.map((d) => (d.key === day ? { ...d, state: kept ? 'kept' as const : 'today' as const } : d));
  return {
    ...card,
    keptToday: kept,
    unitsThisWeek,
    isComplete,
    streak: { ...card.streak, current, best: Math.max(card.streak.best, current) },
    days: mark(card.days),
    week: mark(card.week),
  };
}

interface PromiseCardProps {
  card: PromiseCardData;
  settings: UserSettings;
  showExperiment: boolean;
  /** Colours of the squares that fly from the button after a tap. */
  burst: PromiseColor[] | null;
  onToggle: () => void;
  onLook: (look: PromiseLook) => void;
}

/** One promise in its own colour. The whole card fills with it once it is kept. */
export function PromiseCard({ card, settings, showExperiment, burst, onToggle, onLook }: PromiseCardProps) {
  const [editing, setEditing] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const kept = card.keptToday;
  const quiet = kept ? 'text-white' : 'text-ink-secondary';
  const note = settings.showLapses ? lapse(card) : null;
  const view = card.look.view ?? settings.view;

  const toggle = () => {
    onToggle();
    // A card that moves down the list would drop the focus
    if (settings.keptLast) requestAnimationFrame(() => button.current?.focus({ preventScroll: true }));
  };

  return (
    <motion.li
      layout="position"
      transition={SPRING_SHEET}
      data-hue={card.look.color}
      data-kept={kept || undefined}
      className={cn(
        'space-y-3.5 rounded-2xl border p-4 transition-colors duration-280 ease-diri',
        kept ? 'border-transparent bg-hue-fill text-white' : 'diri-hue-card'
      )}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          aria-label={`Colour and icon: ${card.label}`}
          onClick={() => setEditing(true)}
          className={cn(
            'diri-focus flex size-11 shrink-0 items-center justify-center rounded-xl transition-colors duration-180',
            kept ? 'bg-white/20 text-white hover:bg-white/30' : 'bg-hue/18 text-hue hover:bg-hue/28'
          )}
        >
          <PromiseIcon name={card.look.icon} className="size-5.5" />
        </button>
        <div className="min-w-0 flex-1">
          <h3 className={cn('diri-title wrap-anywhere', kept ? 'text-white' : 'text-ink')}>{card.label}</h3>
          <p className={cn('diri-caption mt-0.5 tabular-nums', quiet)}>
            {card.howOften}, {card.unitsThisWeek} of {card.weeklyTarget} this week
          </p>
          {settings.showStreaks && card.streak.current > 1 && (
            <p className={cn('diri-caption flex items-center gap-1 tabular-nums', kept ? 'text-white' : 'text-ink')}>
              <Flame className={cn('size-3.5', kept ? 'fill-white' : 'fill-hue text-hue')} strokeWidth={2} aria-hidden />
              {card.streak.current} {card.streak.unit}s in a row
            </p>
          )}
          {note && <p className="diri-caption tabular-nums text-status-waiting-ink">{note}</p>}
          {settings.showGoals && card.yearGoal && <p className={cn('diri-caption wrap-anywhere', quiet)}>For: {card.yearGoal}</p>}
          {showExperiment && <p className={cn('diri-caption wrap-anywhere', quiet)}>{card.sprintName}</p>}
        </div>
        <button
          ref={button}
          type="button"
          aria-pressed={kept}
          aria-label={`Kept today: ${card.label}`}
          onClick={toggle}
          className={cn(
            'diri-focus relative flex size-12 shrink-0 items-center justify-center rounded-full border-2 transition-[background-color,border-color,scale] duration-140 ease-diri active:scale-[0.92]',
            kept ? 'border-transparent bg-white text-hue-fill' : 'border-hue text-ink hover:bg-hue/18'
          )}
        >
          {kept ? (
            <motion.span key="kept" initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={SPRING_MODAL_OPEN}>
              <Check className="size-6" strokeWidth={3} aria-hidden />
            </motion.span>
          ) : (
            <Plus className="size-6" strokeWidth={2} aria-hidden />
          )}
          {kept && burst && <Burst colors={burst} pieces={burst.length > 1 ? 26 : 9} reach={burst.length > 1 ? 110 : 34} />}
        </button>
      </div>
      {view === 'days' && <PromiseDays label={card.label} days={card.days} filled={kept} />}
      {view === 'week' && <PromiseWeek label={card.label} days={card.week} filled={kept} />}
      <PromiseLookDialog
        promiseId={card.key}
        label={card.label}
        look={card.look}
        open={editing}
        onOpenChange={setEditing}
        onSaved={(look) => {
          onLook(look);
          setEditing(false);
        }}
      />
    </motion.li>
  );
}
