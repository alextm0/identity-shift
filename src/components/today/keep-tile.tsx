import type { ButtonHTMLAttributes } from 'react';
import { Check, X } from 'lucide-react';
import type { PromiseLook } from '@/lib/promise-look';
import { cn } from '@/lib/utils';
import { PromiseIcon } from './promise-icon';

interface KeepTileProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  name: string;
  look: Pick<PromiseLook, 'color' | 'icon'>;
  /** "slipped" is something to avoid that happened. */
  state: 'open' | 'kept' | 'slipped';
  /** In words, under the name. Without `showAnswer` only a screen reader gets it. */
  answer?: string;
  showAnswer?: boolean;
}

/** One promise to tap at the end of a day: a big round picture that fills with its colour. */
export function KeepTile({ name, look, state, answer, showAnswer, className, ...props }: KeepTileProps) {
  const Mark = state === 'slipped' ? X : Check;
  return (
    <button type="button" data-hue={look.color} className={cn('diri-focus group flex w-21 flex-col items-center gap-2 rounded-2xl p-1 text-center disabled:pointer-events-none', className)} {...props}>
      <span
        aria-hidden
        className={cn(
          'relative flex size-16 items-center justify-center rounded-full transition-[background-color,color,scale] duration-140 ease-diri group-active:scale-[0.92]',
          state === 'kept' ? 'bg-hue-fill text-white' : state === 'slipped' ? 'bg-fill-active text-ink-muted' : 'bg-hue/18 text-hue group-hover:bg-hue/28'
        )}
      >
        <PromiseIcon name={look.icon} className="size-7" />
        {state !== 'open' && (
          <span className={cn('absolute -right-0.5 -bottom-0.5 flex size-6 items-center justify-center rounded-full border-2 border-surface-1', state === 'kept' ? 'bg-status-active text-status-active-fg' : 'bg-status-waiting text-surface-1')}>
            <Mark className="size-3.5" strokeWidth={3.5} />
          </span>
        )}
      </span>
      <span className="min-w-0 max-w-full">
        <span className={cn('diri-caption line-clamp-2 wrap-anywhere', state === 'open' ? 'text-ink-secondary' : 'text-ink')}>{name}</span>
        {answer && <span className={cn(showAnswer ? 'diri-micro block text-ink-secondary' : 'sr-only', state === 'slipped' && 'text-status-waiting-ink')}>{answer}</span>}
      </span>
    </button>
  );
}

/** The tiles in the middle, four in a row on a phone. */
export const KEEP_TILES = 'flex flex-wrap justify-center gap-x-1 gap-y-4';
