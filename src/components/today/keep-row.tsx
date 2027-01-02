import type { ButtonHTMLAttributes } from 'react';
import { Check, Plus, Undo2, X } from 'lucide-react';
import type { PromiseLook } from '@/lib/promise-look';
import { cn } from '@/lib/utils';
import { PromiseIcon } from './promise-icon';
import { SwipeCard } from './swipe-card';

interface KeepRowProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  name: string;
  look: Pick<PromiseLook, 'color' | 'icon'>;
  /** "slipped" is something to avoid that happened. */
  state: 'open' | 'kept' | 'slipped';
  /** In words, under the name. Without `showAnswer` only a screen reader gets it. */
  answer?: string;
  showAnswer?: boolean;
  /** The words of a button of its own. Without them the whole row is the button. */
  pill?: string;
  /** A swipe to either side does this. */
  onSwipe?: () => void;
}

/** One promise at the end of a day: a row that fills with its colour, as its card does on Today. */
export function KeepRow({ name, look, state, answer, showAnswer, pill, onSwipe, className, ...props }: KeepRowProps) {
  const kept = state === 'kept';
  const row = cn(
    'flex min-h-18 w-full items-center gap-3 rounded-2xl border p-3 text-left transition-colors duration-280 ease-diri',
    kept ? 'border-transparent bg-hue-fill text-white' : 'diri-hue-card'
  );
  const inside = (
    <>
      <span aria-hidden className={cn('flex size-11 shrink-0 items-center justify-center rounded-xl', kept ? 'bg-white/20 text-white' : 'bg-hue/14 text-hue')}>
        <PromiseIcon name={look.icon} className="size-5.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('diri-title line-clamp-2 wrap-anywhere', kept ? 'text-white' : 'text-ink')}>{name}</span>
        {answer && (
          <span className={cn(showAnswer ? 'diri-caption block' : 'sr-only', kept ? 'text-white' : state === 'slipped' ? 'text-status-waiting-ink' : 'text-ink-secondary')}>
            {answer}
          </span>
        )}
      </span>
    </>
  );
  const Mark = state === 'slipped' ? X : kept ? Check : Plus;
  const card = pill ? (
    <div data-hue={look.color} className={row}>
      {inside}
      <button
        type="button"
        className={cn(
          'diri-caption diri-focus h-11 shrink-0 rounded-full border px-4 font-medium transition-[background-color,scale] duration-140 ease-diri active:scale-[0.96] disabled:hidden',
          kept ? 'border-white/60 text-white hover:bg-white/15' : 'border-border-strong text-ink hover:bg-fill-hover',
          className
        )}
        {...props}
      >
        {pill}
      </button>
    </div>
  ) : (
    <button type="button" data-hue={look.color} className={cn(row, 'diri-focus cursor-pointer active:scale-[0.99] disabled:pointer-events-none', className)} {...props}>
      {inside}
      <span
        aria-hidden
        className={cn(
          'flex size-11 shrink-0 items-center justify-center rounded-full border-[1.75px]',
          kept ? 'border-transparent bg-white text-hue-fill' : state === 'slipped' ? 'border-status-waiting text-status-waiting-ink' : 'border-hue/75 text-ink'
        )}
      >
        <Mark className="size-5.5" strokeWidth={kept ? 3 : 2} />
      </span>
    </button>
  );
  if (!onSwipe) return card;
  const swipe = { label: kept ? 'Take back' : 'Keep', icon: kept ? Undo2 : Check, run: onSwipe, className: kept ? 'bg-fill-active text-ink' : 'bg-hue-fill text-white' };
  return (
    <div data-hue={look.color}>
      <SwipeCard right={swipe} left={swipe}>{card}</SwipeCard>
    </div>
  );
}

export const KEEP_ROWS = 'space-y-2';
