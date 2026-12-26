'use client';

import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Flame, Palette, Plus, Undo2 } from 'lucide-react';
import { SPRING_MODAL_OPEN, SPRING_SHEET } from '@/lib/motion/springs';
import type { PromiseColor, PromiseLook } from '@/lib/promise-look';
import type { UserSettings } from '@/lib/user-settings';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import type { PromiseMarkValue } from '@/lib/validators';
import type { PromiseDay } from '@/use-cases/promise-days';
import type { Streak } from '@/use-cases/streaks';
import type { PromiseWeekBar } from '@/use-cases/today';
import { Amount } from './amount';
import { Burst } from './burst';
import { PromiseDays, PromiseWeek, PromiseWeeks } from './promise-days';
import { PromiseIcon } from './promise-icon';
import { PromiseLookDialog } from './promise-look-dialog';
import { SwipeCard } from './swipe-card';

export interface PromiseCardData {
  key: string;
  label: string;
  look: PromiseLook;
  /** Something to do, or something to avoid. */
  kind: 'do' | 'avoid';
  /** When and where */
  cue?: string | null;
  /** Promises with the same one stand together */
  group?: string | null;
  /** How much a day takes, when it is counted, and how much is done today. */
  target?: number | null;
  unit?: string | null;
  amountToday?: number;
  /** "Every day", "3 times a week" */
  howOften: string;
  unitsThisWeek: number;
  weeklyTarget: number;
  isComplete: boolean;
  days: PromiseDay[];
  /** Monday to Sunday */
  week: PromiseDay[];
  weeks: PromiseWeekBar[];
  streak: Streak & { unit: 'day' | 'week' };
  keptToday: boolean;
  /** Only for something to avoid: it happened. */
  brokenToday: boolean;
  /** What was said today of the same promise in the experiment before, or before it was added again. Then today is not owed any more. */
  earlier?: 'kept' | 'broken';
  /** False for a weekly promise and on a weekday it skips. */
  owedToday: boolean;
  /** Owed, or a weekly promise that needs today to still make the week. */
  dueToday: boolean;
  /** `off` of these days were days off. */
  lastKept: { days: number; off?: number; ever: boolean };
  sprintName?: string;
  /** The goal of the year it serves. */
  yearGoal?: string;
}

/** A promise owed every day is worth a word after two days. One with free days gets a week. */
function lapse({ kind, lastKept, keptToday, owedToday }: PromiseCardData) {
  if (kind === 'avoid' || keptToday || lastKept.days - (lastKept.off ?? 0) < (owedToday ? 2 : 7)) return null;
  return lastKept.ever ? `Last kept ${lastKept.days} days ago` : 'Not kept yet';
}

/** A whole week off has nothing to count against. */
const thisWeek = ({ kind, unitsThisWeek: kept, weeklyTarget: target }: PromiseCardData) =>
  target === 0 && kept === 0 ? 'off this week' : `${kept}${target > 0 ? ` of ${target}` : ''}${kind === 'avoid' ? ' clean' : target > 0 ? '' : ' kept'} this week`;

/** Where a card stands today, as a tap changes it. */
export const stateOf = (card: Pick<PromiseCardData, 'keptToday' | 'brokenToday' | 'amountToday'>) => `${markOf(card)} ${card.amountToday ?? 0}`;

export const markOf = (card: Pick<PromiseCardData, 'keptToday' | 'brokenToday'>): PromiseMarkValue =>
  (card.keptToday ? 'kept' : card.brokenToday ? 'broken' : 'none');

/** The day counts as kept: by this card, or by what was said earlier today, before the promise went on in a new experiment. */
export const isKept = ({ keptToday, brokenToday, earlier }: Pick<PromiseCardData, 'keptToday' | 'brokenToday' | 'earlier'>) =>
  !brokenToday && earlier !== 'broken' && (keptToday || earlier === 'kept');

/** Whether this one is part of today. What happened although it should not have is too, or the rest would read as "Everything kept". */
export const countsToday = (card: PromiseCardData) => card.dueToday || isKept(card) || card.brokenToday || card.earlier === 'broken';

/** What the card shows between the tap and the answer of the server. */
export function withMark(card: PromiseCardData, day: string, mark: PromiseMarkValue, amount?: number): PromiseCardData {
  if (amount !== undefined) card = { ...card, amountToday: amount };
  if (markOf(card) === mark) return card;
  // Something to avoid: what was said of it earlier today changes with it
  const earlier = card.kind === 'avoid' && card.earlier ? (mark === 'broken' ? 'broken' as const : 'kept' as const) : card.earlier;
  const marked = { ...card, earlier, keptToday: mark === 'kept', brokenToday: mark === 'broken' };
  const kept = isKept(marked);
  const change = Number(kept) - Number(isKept(card));
  const unitsThisWeek = card.unitsThisWeek + change;
  const isComplete = card.weeklyTarget > 0 && unitsThisWeek >= card.weeklyTarget;
  const { before, unit } = card.streak;
  const current = before + ((unit === 'day' ? kept : isComplete) ? 1 : 0);
  const state = kept ? 'kept' : mark === 'broken' || earlier === 'broken' ? 'missed' : 'today';
  const withDay = (days: PromiseDay[]) => days.map((d) => (d.key === day ? { ...d, state } as const : d));
  return {
    ...marked,
    unitsThisWeek,
    isComplete,
    streak: { ...card.streak, current, best: Math.max(card.streak.best, current) },
    days: withDay(card.days),
    week: withDay(card.week),
    weeks: card.weeks.map((w) => (w.isCurrent ? { ...w, kept: w.kept + change } : w)),
  };
}

interface PromiseCardProps {
  card: PromiseCardData;
  settings: UserSettings;
  showExperiment: boolean;
  /** Colours of the squares that fly from the button after a tap. */
  burst: PromiseColor[] | null;
  onToggle: () => void;
  /** For a counted promise: how much is done today in all. */
  onAmount?: (amount: number) => void;
  onAdd?: (step: number) => void;
  onTimer?: () => void;
  timeLeft?: string;
  /** The key that keeps it, shown where there is a keyboard. */
  shortcut?: number;
  onLook: (look: PromiseLook) => void;
  onArchive?: () => Promise<void>;
}

/** One promise in its own colour. The whole card fills with it once it is kept. */
export function PromiseCard({ card, settings, showExperiment, burst, onToggle, onAmount, onAdd, onTimer, timeLeft, shortcut, onLook, onArchive }: PromiseCardProps) {
  const [editing, setEditing] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const kept = card.keptToday;
  const quiet = kept ? 'text-white' : 'text-ink-secondary';
  const note = settings.showLapses ? lapse(card) : null;
  const view = card.look.view ?? settings.view;
  const avoid = card.kind === 'avoid';
  const happened = card.brokenToday || card.earlier === 'broken';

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
    >
      <SwipeCard
        right={avoid ? undefined : {
          label: kept ? 'Take back' : 'Keep',
          icon: kept ? Undo2 : Check,
          run: toggle,
          className: kept ? 'bg-fill-active text-ink' : 'bg-hue-fill text-white',
        }}
        left={{ label: 'Options', icon: Palette, run: () => setEditing(true), className: 'bg-fill-active text-ink' }}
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
              {avoid && 'Avoid. '}{card.howOften}, {thisWeek(card)}
            </p>
            {card.cue && <p className={cn('diri-caption wrap-anywhere', kept ? 'text-white' : 'text-ink')}>{card.cue}</p>}
            {settings.showStreaks && card.streak.current > 1 && (
              <p className={cn('diri-caption flex items-center gap-1 tabular-nums', kept ? 'text-white' : 'text-ink')}>
                <Flame className={cn('size-3.5', kept ? 'fill-white' : 'fill-hue text-hue')} strokeWidth={2} aria-hidden />
                {card.streak.current} {card.streak.unit}s in a row
              </p>
            )}
            {card.earlier === 'kept' && !kept && !avoid && <p className="diri-caption text-ink">Already kept today</p>}
            {note && <p className="diri-caption tabular-nums text-status-waiting-ink">{note}</p>}
            {settings.showGoals && card.yearGoal && <p className={cn('diri-caption wrap-anywhere', quiet)}>For: {card.yearGoal}</p>}
            {showExperiment && <p className={cn('diri-caption wrap-anywhere', quiet)}>{card.sprintName}</p>}
          </div>
          {shortcut !== undefined && (
            <span aria-hidden className="mt-3.5 hidden lg:pointer-fine:block">
              <kbd className={cn('diri-kbd', kept ? 'border-white/60 text-white' : 'text-ink-secondary')}>{shortcut}</kbd>
            </span>
          )}
          {!avoid && <button
            ref={button}
            type="button"
            aria-pressed={kept}
            aria-label={`Kept today: ${card.label}`}
            aria-keyshortcuts={shortcut?.toString()}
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
          </button>}
        </div>
        {avoid && (
          <div className="flex items-center justify-between gap-3">
            <p aria-live="polite" className={cn('diri-body', happened ? 'text-status-waiting-ink' : kept ? 'text-white' : 'text-ink')}>
              {happened ? 'It happened today' : isKept(card) ? 'Clean today' : 'Clean so far'}
            </p>
            {/* Said before it went on in this experiment, it is changed on the page of the day */}
            {(card.brokenToday || !happened) && <Button
              type="button"
              variant="outline"
              aria-label={`${card.brokenToday ? 'Take it back' : 'It happened'}: ${card.label}`}
              onClick={onToggle}
              className={cn('h-11 shrink-0 rounded-full', kept && 'border-white/60 bg-transparent text-white hover:bg-white/15 hover:text-white')}
            >
              {card.brokenToday ? 'Take it back' : 'It happened'}
            </Button>}
          </div>
        )}
        {!avoid && card.target && onAmount && onAdd && (
          <Amount card={card} target={card.target} kept={kept} onAmount={onAmount} onAdd={onAdd} onTimer={card.unit === 'minutes' ? onTimer : undefined} timeLeft={timeLeft} />
        )}
        {view === 'days' && <PromiseDays label={card.label} days={card.days} filled={kept} />}
        {view === 'weeks' && <PromiseWeeks label={card.label} weeks={card.weeks} filled={kept} />}
        {view === 'week' && <PromiseWeek label={card.label} days={card.week} filled={kept} />}
      </SwipeCard>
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
        onArchive={onArchive && (() => {
          setEditing(false);
          setArchiving(true);
        })}
      />
      {onArchive && (
        <ConfirmDialog
          open={archiving}
          onOpenChange={setArchiving}
          title={`Archive “${card.label}”?`}
          description="It leaves Today and is no longer owed. Its record stays in Days and Statistics."
          confirmText="Archive"
          onConfirm={onArchive}
        />
      )}
    </motion.li>
  );
}
