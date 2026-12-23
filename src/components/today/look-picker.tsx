'use client';

import { useId } from 'react';
import { PROMISE_COLORS, PROMISE_ICONS, type PromiseColor, type PromiseIconName, type PromiseView } from '@/lib/promise-look';
import { cn } from '@/lib/utils';
import { iconLabel, PromiseIcon } from './promise-icon';

/** What a card can show of its record. */
export const PROMISE_VIEW_LABELS: Record<PromiseView, string> = { days: 'Days', week: 'This week', weeks: 'Weeks', none: 'Nothing' };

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
