'use client';

import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Play, Timer } from 'lucide-react';
import { useWidgets } from '@/components/look/look-provider';
import { useScrub } from '@/components/motion/use-scrub';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { amountStep, tick } from '@/lib/motion/gestures';
import { SPRING_SHEET } from '@/lib/motion/springs';
import { MAX_AMOUNT } from '@/lib/validators';
import { cn } from '@/lib/utils';
import { amountSteps } from '@/use-cases/amounts';
import type { PromiseCardData } from './promise-card';

interface AmountProps {
  card: Pick<PromiseCardData, 'label' | 'unit' | 'amountToday'>;
  target: number;
  kept: boolean;
  /** A new amount in all, typed by hand. */
  onAmount: (amount: number) => void;
  /** One of the buttons: this much more. */
  onAdd: (step: number) => void;
  /** For a promise counted in minutes: start the timer, or go back to the one that runs. */
  onTimer?: () => void;
  /** What is left on the timer of this promise, while there is one. */
  timeLeft?: string;
}

/** The ticks of the ruler, less one. */
const RULER = 30;

/** How far a counted promise is today, with a button or two to add to it. */
export function Amount({ card, target, kept, onAmount, onAdd, onTimer, timeLeft }: AmountProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const widgets = useWidgets();
  // Kept is all of it, also when another screen kept it without a number, so adding more never takes it back
  const done = kept ? Math.max(card.amountToday ?? 0, target) : card.amountToday ?? 0;
  const unit = card.unit ?? '';

  // What a finger on the bar is at, until it lifts and that is saved
  const [dragged, setDragged] = useState<number | null>(null);
  const under = useRef<number | null>(null);
  const shown = dragged ?? done;
  const step = amountStep(target);

  // It moves by as much as the finger does, from where it was: a nudge is a step, never a jump to the finger.
  // What was counted above the target stays.
  const amountAt = (moved: number, bar: HTMLElement) => {
    const steps = Math.round(((moved / bar.getBoundingClientRect().width) * target) / step);
    return Math.min(Math.max(target, done), Math.max(0, done + steps * step));
  };
  const letGo = () => {
    under.current = null;
    setDragged(null);
  };
  const slide = useScrub({
    onScrub: (x, _y, bar, from) => {
      const next = amountAt(x - from.x, bar);
      if (next === under.current) return;
      if (under.current !== null) tick();
      under.current = next;
      setDragged(next);
    },
    onEnd: () => {
      const next = under.current;
      letGo();
      if (next !== null && next !== done) onAmount(next);
    },
    onCancel: letGo,
  });
  const onKeyDown = (event: React.KeyboardEvent) => {
    const next = {
      ArrowRight: Math.min(Math.max(target, done), done + step),
      ArrowUp: Math.min(Math.max(target, done), done + step),
      ArrowLeft: Math.max(0, done - step),
      ArrowDown: Math.max(0, done - step),
      Home: 0,
      End: target,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    if (next !== done) onAmount(next);
  };

  const outline = cn('h-11 rounded-full tabular-nums', kept && 'border-white/60 bg-transparent text-white hover:bg-white/15 hover:text-white');

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (draft) onAmount(Math.min(Number(draft), MAX_AMOUNT * 10));
    setDraft(null);
  };

  return (
    <div className="space-y-2.5">
      {/* Takes the room of the bar, and is taller than it, so that a finger can find it */}
      {widgets && (
        <p aria-hidden className="flex items-baseline gap-2 tabular-nums">
          <span className="text-[44px] leading-none font-bold tracking-tight">{shown}</span>
          <span className={cn('diri-caption', kept ? 'text-white' : 'text-ink-secondary')}>of {target} {unit}</span>
        </p>
      )}
      <div className={cn('relative', widgets ? 'h-11' : 'h-2')}>
        <div
          role="slider"
          tabIndex={0}
          data-no-swipe
          aria-label={`Done today: ${card.label}`}
          aria-valuemin={0}
          aria-valuemax={target}
          aria-valuenow={Math.min(shown, target)}
          aria-valuetext={`${shown} of ${target} ${unit}`}
          {...slide}
          onKeyDown={onKeyDown}
          className={cn('diri-focus absolute inset-x-0 flex h-11 cursor-ew-resize touch-pan-y touch-pinch-zoom items-center rounded-lg select-none', widgets ? 'top-0' : '-top-4.5')}
        >
          {widgets ? (
            <span aria-hidden className="flex h-full w-full items-end justify-between">
              {Array.from({ length: RULER + 1 }, (_, i) => {
                const at = Math.round((Math.min(shown, target) / target) * RULER);
                return (
                  <span
                    key={i}
                    className={cn(
                      'w-[3px] rounded-full transition-[height,background-color] duration-140 ease-diri',
                      i === at && shown > 0 ? 'h-11' : i % 5 ? 'h-5' : 'h-8',
                      i <= at && shown > 0 ? (kept ? 'bg-white' : i === at ? 'bg-ink' : 'bg-hue') : kept ? 'bg-white/35' : 'bg-fill-pressed'
                    )}
                  />
                );
              })}
            </span>
          ) : (
          <div className={cn('relative w-full rounded-full transition-[height] duration-140 ease-diri', dragged === null ? 'h-2' : 'h-3.5', kept ? 'bg-white/25' : 'bg-hue/18')}>
            <motion.div
              initial={false}
              animate={{ width: `${Math.min(100, (shown / target) * 100)}%` }}
              transition={dragged === null ? SPRING_SHEET : { duration: 0 }}
              className={cn('relative h-full rounded-full', kept ? 'bg-white' : 'bg-hue')}
            >
              <span
                aria-hidden
                className={cn(
                  'absolute top-1/2 right-0 size-4 translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-[scale] duration-140 ease-diri',
                  dragged !== null && 'scale-150',
                  kept ? 'border-hue-fill bg-white' : 'border-surface-2 bg-hue'
                )}
              />
            </motion.div>
          </div>
          )}
        </div>
      </div>
      {onTimer && (timeLeft || !kept) && (
        <Button type="button" variant="outline" onClick={onTimer} className={cn(outline, 'w-full gap-2 border-hue/60')}>
          {timeLeft ? <><Timer className="size-4" aria-hidden /> {timeLeft} left</> : <><Play className="size-4 fill-current" aria-hidden /> Start timer</>}
        </Button>
      )}
      {draft === null ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            aria-label={`Set the amount: ${card.label}`}
            onClick={() => setDraft(done ? String(done) : '')}
            className={cn(outline, 'tabular-nums')}
          >
            {shown} of {target} {unit}
          </Button>
          <div className="flex gap-2">
            {amountSteps(target).map((step) => (
              <Button key={step} type="button" variant="outline" aria-label={`Add ${step} ${unit}: ${card.label}`} onClick={() => onAdd(step)} className={outline}>
                +{step}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <form onSubmit={save} className="flex gap-2">
          <Input
            aria-label={`Done today, in ${unit || 'all'}: ${card.label}`}
            autoFocus
            inputMode="numeric"
            enterKeyHint="done"
            value={draft}
            onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className={cn('h-11 w-28 tabular-nums', kept && 'border-white/60 text-white')}
          />
          <Button type="submit" variant="outline" className={outline}>Save</Button>
          <Button type="button" variant="ghost" onClick={() => setDraft(null)} className={cn('h-11', kept && 'text-white hover:bg-white/15 hover:text-white')}>Cancel</Button>
        </form>
      )}
    </div>
  );
}
