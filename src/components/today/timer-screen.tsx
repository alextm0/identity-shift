'use client';

import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, ChevronDown, Pause, Play } from 'lucide-react';
import { useSwipeDown } from '@/components/motion/use-swipe-down';
import { Button } from '@/components/ui/button';
import { SPRING_MODAL_OPEN } from '@/lib/motion/springs';
import type { PromiseColor } from '@/lib/promise-look';
import { cn } from '@/lib/utils';
import { clock, elapsedMs, minutesDone, type FocusTimer } from '@/use-cases/timer';
import { Burst } from './burst';

const TICKS = 72;
/** Four seconds in, six out: the pace that calms breathing down. */
const BREATH = { duration: 10, times: [0, 0.4, 1], repeat: Infinity, ease: 'easeInOut' as const };

export interface TimerSubject {
  label: string;
  color: PromiseColor;
}

interface TimerScreenProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subject: TimerSubject;
  /** Null once it is done. */
  timer: FocusTimer | null;
  now: number;
  /** The minutes it ran, once its time is up. */
  finished: number | null;
  /** The minutes could not be saved. */
  unsaved?: boolean;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onDiscard: () => void;
}

/** Keeps the screen on while time is being counted and watched. */
function useAwake(awake: boolean) {
  useEffect(() => {
    if (!awake || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let over = false;
    const hold = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then((held) => (over ? void held.release() : (lock = held))).catch(() => {});
    };
    hold();
    document.addEventListener('visibilitychange', hold);
    return () => {
      over = true;
      document.removeEventListener('visibilitychange', hold);
      void lock?.release().catch(() => {});
    };
  }, [awake]);
}

/** The whole screen for one stretch of time: a dial that fills, and something to breathe with. */
export function TimerScreen({ open, onOpenChange, subject, timer, now, finished, unsaved = false, onPause, onResume, onStop, onDiscard }: TimerScreenProps) {
  const still = useReducedMotion();
  const paused = timer?.pausedAt != null;
  const done = finished !== null;
  useAwake(open && !done && !paused);
  // Pulled down it is only hidden, like with the button: the time goes on
  const [screen, setScreen] = useState<HTMLDivElement | null>(null);
  useSwipeDown(screen, { onDismiss: () => onOpenChange(false) });

  const total = (timer?.minutes ?? 1) * 60_000;
  const elapsed = done ? total : timer ? elapsedMs(timer, Math.max(now, timer.startedAt)) : 0;
  const lit = Math.floor((elapsed / total) * TICKS);
  const whole = timer ? minutesDone(timer, Math.max(now, timer.startedAt)) : 0;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Content
          ref={setScreen}
          data-hue={subject.color}
          aria-describedby={undefined}
          className={cn(
            'max-md:diri-sheet md:diri-dialog fixed inset-0 z-50 flex flex-col items-center justify-between overflow-y-auto overscroll-contain px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] outline-none transition-colors duration-280',
            done ? 'bg-hue-fill text-white' : 'bg-surface-1 text-ink'
          )}
        >
          {/* What it is pulled by. Out of the column, which spreads its parts apart. */}
          <span
            data-sheet-handle
            aria-hidden
            className={cn('absolute top-[max(0.5rem,env(safe-area-inset-top))] left-1/2 h-1.5 w-9 -translate-x-1/2 touch-none rounded-full md:hidden', done ? 'bg-white/50' : 'bg-ink/25')}
          />
          <div className="flex w-full max-w-sm items-center gap-2">
            {!done && (
              <Button type="button" variant="secondary" className="h-11 rounded-full" onClick={() => onOpenChange(false)}>
                <ChevronDown className="size-4" aria-hidden /> Hide
              </Button>
            )}
          </div>

          <div className="flex w-full max-w-sm flex-col items-center gap-8 py-4 text-center">
            <Dialog.Title className={cn('diri-title wrap-anywhere', done ? 'text-white' : 'text-ink')}>{subject.label}</Dialog.Title>
            <div className="relative flex aspect-square w-full max-w-80 items-center justify-center">
              {!done && (
                <>
                  <motion.span
                    aria-hidden
                    className="absolute inset-[13%] rounded-full bg-hue/10"
                    animate={still || paused ? { scale: 1 } : { scale: [0.86, 1.04, 0.86] }}
                    transition={BREATH}
                  />
                  <motion.span
                    aria-hidden
                    className="absolute inset-[22%] rounded-full bg-hue/14"
                    animate={still || paused ? { scale: 1 } : { scale: [0.8, 1.08, 0.8] }}
                    transition={BREATH}
                  />
                </>
              )}
              <svg viewBox="0 0 200 200" className="absolute inset-0 size-full -rotate-90" aria-hidden>
                {Array.from({ length: TICKS }, (_, i) => {
                  const head = !done && i === lit;
                  return (
                    <line
                      key={i}
                      x1={head ? 176 : 182}
                      x2={head ? 199 : 196}
                      y1="100"
                      y2="100"
                      strokeWidth={head ? 4 : 3}
                      strokeLinecap="round"
                      transform={`rotate(${(i * 360) / TICKS} 100 100)`}
                      className={cn(
                        'transition-[stroke] duration-280',
                        done ? 'stroke-white' : i <= lit ? 'stroke-hue' : 'stroke-hue/20'
                      )}
                    />
                  );
                })}
              </svg>
              {done ? (
                <motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING_MODAL_OPEN} className="relative flex flex-col items-center gap-1">
                  <span className="relative flex size-20 items-center justify-center rounded-full bg-white text-hue-fill">
                    <Check className="size-10" strokeWidth={3} aria-hidden />
                    <Burst colors={[subject.color]} pieces={18} reach={80} />
                  </span>
                  <p role="status" className="diri-title mt-3 tabular-nums">{finished} {finished === 1 ? 'minute' : 'minutes'} done</p>
                  {unsaved && <p role="alert" className="diri-body">Not saved yet. Save it on Today.</p>}
                </motion.div>
              ) : (
                <div className="relative">
                  <p role="timer" className="text-6xl font-semibold tracking-tight tabular-nums text-ink">{clock(total - elapsed)}</p>
                  <p className="diri-caption mt-1 tabular-nums text-ink-secondary">{paused ? 'Paused' : `of ${timer?.minutes ?? 0} minutes`}</p>
                </div>
              )}
            </div>
          </div>

          <div className="flex w-full max-w-sm flex-col items-center gap-2">
            {done ? (
              <Button type="button" size="lg" className="h-12 w-full rounded-full bg-white text-hue-fill hover:bg-white/90" onClick={() => onOpenChange(false)}>
                Back to Today
              </Button>
            ) : (
              <>
                <Button type="button" size="lg" className="h-14 w-full rounded-full bg-hue-fill text-white hover:bg-hue-fill/90" onClick={paused ? onResume : onPause}>
                  {paused ? <><Play className="size-5 fill-current" aria-hidden /> Carry on</> : <><Pause className="size-5 fill-current" aria-hidden /> Pause</>}
                </Button>
                {whole > 0 ? (
                  <Button type="button" variant="outline" size="lg" className="h-12 w-full rounded-full tabular-nums" onClick={onStop}>
                    Stop and count {whole} {whole === 1 ? 'minute' : 'minutes'}
                  </Button>
                ) : null}
                <Button type="button" variant="ghost" className="h-11 text-ink-secondary" onClick={onDiscard}>
                  {whole > 0 ? 'Stop without counting' : 'Stop'}
                </Button>
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
