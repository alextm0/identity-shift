'use client';

import { useState } from 'react';
import { addDays, differenceInCalendarDays, format } from 'date-fns';
import { motion } from 'framer-motion';
import { Check, Flame, Moon, Plus, RotateCcw, Sun, Volume2, VolumeX } from 'lucide-react';
import { Burst } from '@/components/today/burst';
import { PromiseDays, PromiseGrid, PromiseWeek, PromiseWeeks } from '@/components/today/promise-days';
import { Segmented } from '@/components/ui/segmented';
import { PromiseIcon } from '@/components/today/promise-icon';
import { SPRING_MODAL_OPEN, SPRING_SHEET } from '@/lib/motion/springs';
import { PROMISE_COLORS, type PromiseColor, type PromiseIconName } from '@/lib/promise-look';
import { playSound } from '@/lib/sound/player';
import { DEFAULT_TONES } from '@/lib/sound/sounds';
import { selectResolvedMode, useThemeStore } from '@/lib/theme/use-theme-store';
import type { PromiseDay } from '@/use-cases/promise-days';
import type { PromiseWeekBar } from '@/use-cases/today';
import { cn } from '@/lib/utils';

type DemoView = 'days' | 'grid' | 'weeks' | 'week';

const VIEWS: { value: DemoView; label: string }[] = [
  { value: 'days', label: 'Calendar' },
  { value: 'grid', label: 'Grid' },
  { value: 'weeks', label: 'Chart' },
  { value: 'week', label: 'Week' },
];

interface DemoPromise {
  id: string;
  label: string;
  cue: string;
  color: PromiseColor;
  icon: PromiseIconName;
  view: DemoView;
  /** Times a week. The first days of each week are the ones that count. */
  targetWeek: number;
  /** Days in a row, shown for the daily one. */
  streak?: number;
  initialKept: boolean;
  /** Days kept in each week, oldest first, one character a day from Monday: x kept, . not. */
  weeks: string[];
}

// A Friday late in a month, ten weeks after the first promise began, so that the grid has a month to show
const TODAY = new Date(2027, 0, 22);
const START = new Date(2026, 10, 16);
const TODAY_INDEX = differenceInCalendarDays(TODAY, START);

const INITIAL_PROMISES: DemoPromise[] = [
  {
    id: 'read',
    label: 'Read 10 pages before bed',
    cue: 'Phone in kitchen',
    color: 'green',
    icon: 'book',
    view: 'days',
    targetWeek: 7,
    streak: 9,
    initialKept: true,
    weeks: ['xx.xx..', 'x.xxx.x', 'xxx.xx.', 'xxxx.x.', 'x.xxxxx', 'xxxxx.x', 'xxx.xxx', 'xxxxxx.', 'x.xxxxx', 'xxxx'],
  },
  {
    id: 'write',
    label: 'Write 250 words',
    cue: 'After the first coffee',
    color: 'violet',
    icon: 'pen',
    view: 'grid',
    targetWeek: 5,
    initialKept: false,
    weeks: ['x..x...', 'x.x.x..', '.xx.x..', 'xx.xx..', 'xxx.x..', 'xx.xxx.', 'xxxxx..', 'xxxx.x.', 'xxxxx..', 'xxxx'],
  },
  {
    id: 'gym',
    label: 'Strength training',
    cue: 'Bag packed the night before',
    color: 'orange',
    icon: 'dumbbell',
    view: 'weeks',
    targetWeek: 4,
    initialKept: false,
    weeks: ['x......', 'x..x...', '.x.....', 'x..x...', 'x.x.x..', 'x..x...', 'x.x.x..', 'xx.x.x.', 'x.x.xx.', 'x.x'],
  },
];

function buildDays(weeks: string[], keptToday: boolean): PromiseDay[] {
  const marks = weeks.map((week) => week.padEnd(7, '.')).join('');
  return Array.from({ length: 70 }, (_, i) => {
    const key = format(addDays(START, i), 'yyyy-MM-dd');
    if (i > TODAY_INDEX) return { key, state: 'future' };
    if (i === TODAY_INDEX) return { key, state: keptToday ? 'kept' : 'today' };
    return { key, state: marks[i] === 'x' ? 'kept' : 'missed' };
  });
}

function buildWeeks(days: PromiseDay[], target: number): PromiseWeekBar[] {
  return Array.from({ length: 8 }, (_, i) => {
    const week = days.slice((i + 2) * 7, (i + 3) * 7);
    return { key: week[0].key, kept: week.filter((d) => d.state === 'kept').length, target, isCurrent: i === 7 };
  });
}

const RING_SIZE = 68;
const RING_STROKE = 7.5;
const RING_R = (RING_SIZE - RING_STROKE) / 2;
const RING_C = 2 * Math.PI * RING_R;
const RING_GAP = RING_STROKE + 4;

export function InteractiveToday() {
  const [keptMap, setKeptMap] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(INITIAL_PROMISES.map((p) => [p.id, p.initialKept]))
  );
  const [burst, setBurst] = useState<{ id: string; colors: PromiseColor[] } | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [views, setViews] = useState<Record<string, DemoView>>(() =>
    Object.fromEntries(INITIAL_PROMISES.map((p) => [p.id, p.view]))
  );
  const mode = useThemeStore(selectResolvedMode);
  const toggleMode = useThemeStore((s) => s.toggleMode);

  const keptCount = INITIAL_PROMISES.filter((p) => keptMap[p.id]).length;
  const allKept = keptCount === INITIAL_PROMISES.length;

  const toggle = (p: DemoPromise) => {
    const next = !keptMap[p.id];
    const nextMap = { ...keptMap, [p.id]: next };
    const nextAllKept = INITIAL_PROMISES.every((item) => nextMap[item.id]);
    setKeptMap(nextMap);

    if (next) {
      setBurst({ id: p.id, colors: nextAllKept ? PROMISE_COLORS.slice(0, 8) : [p.color] });
      if (soundOn) playSound(nextAllKept ? DEFAULT_TONES.dayDone : DEFAULT_TONES.kept);
    } else {
      if (soundOn) playSound(DEFAULT_TONES.takenBack);
    }
  };

  const reset = () => {
    setKeptMap(Object.fromEntries(INITIAL_PROMISES.map((p) => [p.id, p.initialKept])));
    setBurst(null);
    setViews(Object.fromEntries(INITIAL_PROMISES.map((p) => [p.id, p.view])));
  };

  const slot = RING_C / INITIAL_PROMISES.length;
  const arcLen = Math.max(1, slot - RING_GAP);

  return (
    <div className="space-y-3">
      {/* Live interactive device preview */}
      <div className="diri-shadow-2 diri-glow relative overflow-hidden rounded-[22px] border border-border-strong bg-surface-1 p-5 sm:p-6">
        {/* Header: weekday + date + segmented ring */}
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 space-y-0.5">
            <p className="text-[24px] leading-tight font-semibold tracking-[-0.025em] text-ink">Friday</p>
            <p className="diri-caption text-ink-secondary">January 22</p>
            <p className="diri-caption flex items-center gap-1.5 pt-1 tabular-nums text-ink-secondary">
              <Flame className="size-3.5 fill-status-waiting text-status-waiting" strokeWidth={2} aria-hidden />
              <span className="font-medium text-ink">{allKept ? '20 days' : '19 days'}</span>
              <span aria-hidden className="text-ink-muted">·</span>
              <span>{allKept ? 'Everything kept' : 'Tap a promise below'}</span>
            </p>
          </div>

          <div className="relative size-[68px] shrink-0" role="img" aria-label={`${keptCount} of ${INITIAL_PROMISES.length} kept today`}>
            <svg viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`} className="-rotate-90" fill="none" strokeWidth={RING_STROKE} strokeLinecap="round" aria-hidden>
              {INITIAL_PROMISES.map((p, i) => {
                const isKept = Boolean(keptMap[p.id]);
                const turn = `rotate(${(i * 360) / INITIAL_PROMISES.length + (RING_GAP / 2 / RING_C) * 360} ${RING_SIZE / 2} ${RING_SIZE / 2})`;
                const arc = { cx: RING_SIZE / 2, cy: RING_SIZE / 2, r: RING_R, transform: turn };
                return (
                  <g key={p.id} data-hue={p.color}>
                    <circle {...arc} strokeDasharray={`${arcLen} ${RING_C}`} className="stroke-hue/22" />
                    <circle
                      {...arc}
                      strokeDasharray={`${isKept ? arcLen : 0} ${RING_C}`}
                      className={cn('stroke-hue transition-[stroke-dasharray,opacity] duration-500 ease-diri', !isKept && 'opacity-0')}
                    />
                  </g>
                );
              })}
            </svg>
            <span aria-hidden className="absolute inset-0 flex items-center justify-center text-[17px] font-semibold tracking-[-0.02em] tabular-nums text-ink">
              {keptCount}<span className="font-normal text-ink-muted">/{INITIAL_PROMISES.length}</span>
            </span>
          </div>
        </div>

        {/* Interactive promise cards */}
        <ul className="mt-5 space-y-2.5">
          {INITIAL_PROMISES.map((p) => {
            const kept = Boolean(keptMap[p.id]);
            const delta = Number(kept) - Number(p.initialKept);
            const streak = p.streak && p.streak + delta;
            const days = buildDays(p.weeks, kept);
            const week = days.slice(63, 70);
            const weekKept = week.filter((d) => d.state === 'kept').length;
            const view = views[p.id];

            return (
              <motion.li
                key={p.id}
                layout="position"
                transition={SPRING_SHEET}
                data-hue={p.color}
                className={cn(
                  'space-y-3 rounded-2xl border p-3.5 transition-colors duration-280 ease-diri',
                  kept ? 'border-transparent bg-hue-fill text-white' : 'diri-hue-card'
                )}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      'flex size-9 shrink-0 items-center justify-center rounded-xl transition-colors duration-180',
                      kept ? 'bg-white/20 text-white' : 'bg-hue/14 text-hue'
                    )}
                  >
                    <PromiseIcon name={p.icon} className="size-4.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={cn('text-[15px] leading-snug font-semibold tracking-[-0.01em] text-pretty', kept ? 'text-white' : 'text-ink')}>
                      {p.label}
                    </p>
                    <p className={cn('diri-caption mt-0.5 flex flex-wrap items-center gap-x-1.5 tabular-nums', kept ? 'text-white/90' : 'text-ink-secondary')}>
                      <span>{p.cue}</span>
                      <span aria-hidden className={kept ? 'text-white/50' : 'text-ink-muted'}>·</span>
                      <span>{weekKept}/{p.targetWeek}</span>
                      {streak && (
                        <>
                        <span aria-hidden className={kept ? 'text-white/50' : 'text-ink-muted'}>·</span>
                        <span className={cn('inline-flex items-center gap-0.5', kept ? 'text-white' : 'text-ink')}>
                          <Flame className={cn('size-3', kept ? 'fill-white' : 'fill-hue text-hue')} strokeWidth={2} aria-hidden />
                          {streak}d
                        </span>
                        </>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-pressed={kept}
                    aria-label={`Try marking: ${p.label}`}
                    onClick={() => toggle(p)}
                    className={cn(
                      'diri-focus relative flex size-10 shrink-0 items-center justify-center rounded-full border-[1.75px] transition-[background-color,border-color,scale] duration-140 ease-diri active:scale-[0.9] max-md:size-11',
                      kept ? 'border-transparent bg-white text-hue-fill' : 'border-hue/75 text-ink hover:border-hue hover:bg-hue/14'
                    )}
                  >
                    {kept ? (
                      <motion.span key="check" initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={SPRING_MODAL_OPEN}>
                        <Check className="size-5" strokeWidth={3} aria-hidden />
                      </motion.span>
                    ) : (
                      <Plus className="size-5" strokeWidth={2} aria-hidden />
                    )}
                    {kept && burst?.id === p.id && (
                      <Burst colors={burst.colors} pieces={burst.colors.length > 1 ? 24 : 9} reach={burst.colors.length > 1 ? 96 : 32} />
                    )}
                  </button>
                </div>
                {view === 'days' && <PromiseDays label={p.label} days={days} filled={kept} trimFuture weeks={3} />}
                {view === 'grid' && <PromiseGrid label={p.label} days={days} filled={kept} />}
                {view === 'weeks' && <PromiseWeeks label={p.label} weeks={buildWeeks(days, p.targetWeek)} filled={kept} />}
                {view === 'week' && <PromiseWeek label={p.label} days={week} filled={kept} />}
                <Segmented
                  label={`How to show ${p.label}`}
                  value={view}
                  options={VIEWS}
                  onChange={(next) => setViews((all) => ({ ...all, [p.id]: next }))}
                />
              </motion.li>
            );
          })}
        </ul>
      </div>

      {/* Live theme + sound + reset control bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={toggleMode}
            className="diri-focus flex size-8 max-md:size-11 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-fill-hover hover:text-ink"
          >
            {mode === 'dark' ? <Sun className="size-3.5" aria-hidden /> : <Moon className="size-3.5" aria-hidden />}
          </button>
        </div>

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            aria-label={soundOn ? 'Mute demo sounds' : 'Unmute demo sounds'}
            onClick={() => setSoundOn((v) => !v)}
            className="diri-focus flex size-8 max-md:size-11 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-fill-hover hover:text-ink"
          >
            {soundOn ? <Volume2 className="size-3.5" aria-hidden /> : <VolumeX className="size-3.5" aria-hidden />}
          </button>
          <button
            type="button"
            aria-label="Reset demo"
            onClick={reset}
            className="diri-focus diri-caption inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-ink-muted transition-colors hover:bg-fill-hover hover:text-ink max-md:h-11"
          >
            <RotateCcw className="size-3" aria-hidden />
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}

