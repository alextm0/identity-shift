'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Play, Timer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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

/** How far a counted promise is today, with a button or two to add to it. */
export function Amount({ card, target, kept, onAmount, onAdd, onTimer, timeLeft }: AmountProps) {
  const [draft, setDraft] = useState<string | null>(null);
  // Kept is all of it, also when another screen kept it without a number, so adding more never takes it back
  const done = kept ? Math.max(card.amountToday ?? 0, target) : card.amountToday ?? 0;
  const unit = card.unit ?? '';
  const outline = cn('h-11 rounded-full tabular-nums', kept && 'border-white/60 bg-transparent text-white hover:bg-white/15 hover:text-white');

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (draft) onAmount(Math.min(Number(draft), MAX_AMOUNT * 10));
    setDraft(null);
  };

  return (
    <div className="space-y-2.5">
      <div
        role="progressbar"
        aria-label={`Done today: ${card.label}`}
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={Math.min(done, target)}
        aria-valuetext={`${done} of ${target} ${unit}`}
        className={cn('h-2 overflow-hidden rounded-full', kept ? 'bg-white/25' : 'bg-hue/18')}
      >
        <motion.div
          initial={false}
          animate={{ width: `${Math.min(100, (done / target) * 100)}%` }}
          transition={SPRING_SHEET}
          className={cn('h-full rounded-full', kept ? 'bg-white' : 'bg-hue')}
        />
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
            variant="ghost"
            aria-label={`Set the amount: ${card.label}`}
            onClick={() => setDraft(done ? String(done) : '')}
            className={cn('-ml-3 h-11 rounded-full tabular-nums', kept && 'text-white hover:bg-white/15 hover:text-white')}
          >
            {done} of {target} {unit}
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
