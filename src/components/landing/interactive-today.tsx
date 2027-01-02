'use client';

import { useState } from 'react';
import { addDays, format } from 'date-fns';
import { motion } from 'framer-motion';
import { Check, Flame, Moon, Plus, RotateCcw, Sun, Volume2, VolumeX } from 'lucide-react';
import { Burst } from '@/components/today/burst';
import { PromiseDays } from '@/components/today/promise-days';
import { PromiseIcon } from '@/components/today/promise-icon';
import { SPRING_MODAL_OPEN, SPRING_SHEET } from '@/lib/motion/springs';
import { PROMISE_COLORS, type PromiseColor, type PromiseIconName } from '@/lib/promise-look';
import { playSound } from '@/lib/sound/player';
import { DEFAULT_TONES } from '@/lib/sound/sounds';
import { selectActiveThemeId, selectResolvedMode, useThemeStore } from '@/lib/theme/use-theme-store';
import type { ThemePresetId } from '@/lib/theme/types';
import type { PromiseDay } from '@/use-cases/promise-days';
import { cn } from '@/lib/utils';

interface DemoPromise {
  id: string;
  label: string;
  cue: string;
  color: PromiseColor;
  icon: PromiseIconName;
  keptWeek: number;
  targetWeek: number;
  streak: number;
  initialKept: boolean;
  keptIndices: number[];
}

const TODAY = new Date(2027, 0, 1);
const START = addDays(TODAY, -19);

const INITIAL_PROMISES: DemoPromise[] = [
  {
    id: 'read',
    label: 'Read 10 pages before bed',
    cue: 'Phone in kitchen',
    color: 'green',
    icon: 'book',
    keptWeek: 4,
    targetWeek: 7,
    streak: 4,
    initialKept: true,
    keptIndices: [0, 1, 2, 4, 5, 6, 7, 9, 10, 12, 13, 14, 15, 17, 18, 19],
  },
  {
    id: 'walk',
    label: 'Walk outside for 20 minutes',
    cue: 'After lunch',
    color: 'blue',
    icon: 'walk',
    keptWeek: 3,
    targetWeek: 5,
    streak: 2,
    initialKept: false,
    keptIndices: [1, 3, 5, 6, 8, 10, 12, 14, 16, 18],
  },
  {
    id: 'write',
    label: 'Write 250 words',
    cue: 'First thing, after coffee',
    color: 'violet',
    icon: 'pen',
    keptWeek: 4,
    targetWeek: 5,
    streak: 5,
    initialKept: false,
    keptIndices: [0, 2, 3, 4, 6, 7, 9, 11, 13, 15, 16, 17, 18],
  },
];

const THEME_SWATCHES: { id: ThemePresetId; label: string; dot: string }[] = [
  { id: 'dusk', label: 'Dusk', dot: '#A78BFA' },
  { id: 'neutral', label: 'Neutral', dot: '#8E8E93' },
  { id: 'rose-pine', label: 'Rosé Pine', dot: '#EBBCBA' },
  { id: 'tokyo-night', label: 'Tokyo', dot: '#7AA2F7' },
];

function buildDays(indices: number[], keptToday: boolean): PromiseDay[] {
  const set = new Set(keptToday ? [...indices, 19] : indices.filter((n) => n !== 19));
  return Array.from({ length: 28 }, (_, i) => {
    const key = format(addDays(START, i), 'yyyy-MM-dd');
    if (i > 19) return { key, state: 'future' };
    if (i === 19) return { key, state: keptToday ? 'kept' : 'today' };
    return { key, state: set.has(i) ? 'kept' : i === 8 ? 'unknown' : 'missed' };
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
  const preset = useThemeStore(selectActiveThemeId);
  const mode = useThemeStore(selectResolvedMode);
  const selectPreset = useThemeStore((s) => s.selectPreset);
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
            <p className="diri-caption text-ink-secondary">January 1 · Day 20 of 28</p>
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
            const weekKept = p.keptWeek + delta;
            const streak = p.streak + delta;
            const days = buildDays(p.keptIndices, kept);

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
                    <p className={cn('text-[15px] leading-snug font-semibold tracking-[-0.01em] truncate', kept ? 'text-white' : 'text-ink')}>
                      {p.label}
                    </p>
                    <p className={cn('diri-caption mt-0.5 flex items-center gap-1.5 tabular-nums', kept ? 'text-white/90' : 'text-ink-secondary')}>
                      <span className="truncate">{p.cue}</span>
                      <span aria-hidden className={kept ? 'text-white/50' : 'text-ink-muted'}>·</span>
                      <span>{weekKept}/{p.targetWeek}</span>
                      <span aria-hidden className={kept ? 'text-white/50' : 'text-ink-muted'}>·</span>
                      <span className={cn('inline-flex items-center gap-0.5', kept ? 'text-white' : 'text-ink')}>
                        <Flame className={cn('size-3', kept ? 'fill-white' : 'fill-hue text-hue')} strokeWidth={2} aria-hidden />
                        {streak}d
                      </span>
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
                <PromiseDays label={p.label} days={days} filled={kept} trimFuture />
              </motion.li>
            );
          })}
        </ul>
      </div>

      {/* Live theme + sound + reset control bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1" role="group" aria-label="Try a theme">
          {THEME_SWATCHES.map((s) => {
            const active = preset === s.id;
            return (
              <button
                key={s.id}
                type="button"
                aria-label={s.label}
                aria-pressed={active}
                onClick={() => selectPreset(s.id)}
                className={cn(
                  'diri-focus diri-caption inline-flex h-8 items-center justify-center gap-1.5 rounded-full px-2.5 transition-colors duration-140 max-md:h-11 max-md:min-w-11',
                  active ? 'bg-fill-active text-ink font-medium' : 'text-ink-muted hover:bg-fill-hover hover:text-ink'
                )}
              >
                <span className="size-2.5 rounded-full" style={{ backgroundColor: s.dot }} aria-hidden />
                <span className="max-sm:hidden">{s.label}</span>
              </button>
            );
          })}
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

