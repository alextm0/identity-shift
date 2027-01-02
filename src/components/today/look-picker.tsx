'use client';

import { useId, type ReactNode } from 'react';
import { PROMISE_COLORS, PROMISE_ICONS, PROMISE_VIEWS, type PromiseColor, type PromiseIconName, type PromiseView } from '@/lib/promise-look';
import { cn } from '@/lib/utils';
import { iconLabel, PromiseIcon } from './promise-icon';

/** What a card can show of its record. */
const VIEW_LABELS: Record<PromiseView, string> = { days: 'Calendar', grid: 'Grid', weeks: 'Chart', week: 'This week', none: 'Nothing' };

const choice = 'flex size-11 cursor-pointer items-center justify-center rounded-xl has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus';

interface LookPickerProps {
  color: PromiseColor;
  icon: PromiseIconName;
  onChange: (change: { color?: PromiseColor; icon?: PromiseIconName }) => void;
}

/** Colour and icon of one promise. */
export function LookPicker({ color: chosenColor, icon: chosenIcon, onChange }: LookPickerProps) {
  const id = useId();
  return (
    <>
      <fieldset data-hue={chosenColor}>
        <legend className="diri-body mb-2 text-ink">Colour</legend>
        <div className="grid grid-cols-5 justify-items-center gap-y-1.5 sm:grid-cols-10">
          {PROMISE_COLORS.map((color) => (
            <label key={color} data-hue={color} className={choice}>
              <input
                type="radio" name={`${id}-color`} value={color} aria-label={color}
                checked={chosenColor === color} onChange={() => onChange({ color })} className="sr-only"
              />
              {/* Open and kept, the two shades a card can have */}
              <span
                className={cn(
                  'size-8 rounded-full bg-linear-135 from-hue-tint from-50% to-hue-fill to-50%',
                  chosenColor === color && 'outline-2 outline-offset-3 outline-ink'
                )}
              />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset data-hue={chosenColor}>
        <legend className="diri-body mb-2 text-ink">Icon</legend>
        <div className="grid grid-cols-6 justify-items-center gap-y-1 sm:grid-cols-8">
          {PROMISE_ICONS.map((icon) => (
            <label
              key={icon}
              className={cn(
                choice, 'transition-colors duration-140',
                chosenIcon === icon ? 'bg-hue-fill text-white' : 'text-ink-secondary hover:bg-fill-hover hover:text-ink'
              )}
            >
              <input
                type="radio" name={`${id}-icon`} value={icon} aria-label={iconLabel(icon)}
                checked={chosenIcon === icon} onChange={() => onChange({ icon })} className="sr-only"
              />
              <PromiseIcon name={icon} className="size-5" />
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}

const small = ['bg-hue', 'bg-hue', 'bg-hue/25', 'bg-hue', 'bg-hue', 'bg-hue', 'bg-hue/25'];

const PREVIEWS: Record<PromiseView, ReactNode> = {
  days: (
    <span className="grid grid-cols-7 gap-1">
      {[...small, ...small.toReversed()].map((shade, i) => <span key={i} className={cn('size-2.5 rounded-[3px]', shade)} />)}
    </span>
  ),
  grid: (
    <span className="grid grid-flow-col grid-rows-3 gap-0.5">
      {[...small, ...small.toReversed()].concat(small.slice(0, 4)).map((shade, i) => <span key={i} className={cn('size-1.5 rounded-[2px]', shade)} />)}
    </span>
  ),
  week: <span className="flex gap-1">{small.map((shade, i) => <span key={i} className={cn('size-2.5 rounded-full', shade)} />)}</span>,
  weeks: (
    <svg viewBox="0 0 48 24" fill="none" className="h-6 w-12 overflow-visible">
      <path d="M2 18L13 10L24 14L35 5L46 7" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-hue" />
      {[[2, 18], [13, 10], [24, 14], [35, 5], [46, 7]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.5" className="fill-hue" />)}
    </svg>
  ),
  none: <span className="h-0.5 w-6 rounded-full bg-ink-muted" />,
};

/** What the card of one promise shows of its days, picked by how it looks. */
export function ViewPicker({ value, color, onChange }: { value: PromiseView; color: PromiseColor; onChange: (view: PromiseView) => void }) {
  const id = useId();
  return (
    <fieldset data-hue={color}>
      <legend className="diri-body mb-2 text-ink">On the card</legend>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {PROMISE_VIEWS.map((view) => (
          <label
            key={view}
            className={cn(
              'flex min-h-22 cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border transition-[background-color,border-color] duration-140 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus',
              value === view ? 'border-hue bg-hue/14' : 'border-border hover:bg-fill-hover'
            )}
          >
            <input type="radio" name={`${id}-view`} value={view} checked={value === view} onChange={() => onChange(view)} className="sr-only" />
            <span aria-hidden className="flex h-6 items-center">{PREVIEWS[view]}</span>
            <span className="diri-caption text-ink">{VIEW_LABELS[view]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
