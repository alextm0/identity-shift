import { BLOCKERS, type BlockerTag } from '@/lib/blockers';
import { cn } from '@/lib/utils';
import { BlockerIcon } from './blocker-icon';

interface BlockerPickerProps {
  labelledBy: string;
  value: BlockerTag | null;
  onChange: (value: BlockerTag | null) => void;
  className?: string;
}

/** What got in the way, one tap. A second tap on the same one takes it back. */
export function BlockerPicker({ labelledBy, value, onChange, className }: BlockerPickerProps) {
  return (
    <div role="group" aria-labelledby={labelledBy} className="grid grid-cols-4 gap-2">
      {BLOCKERS.map(({ value: option, label }) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          onClick={() => onChange(value === option ? null : option)}
          className={cn(
            'diri-caption diri-focus flex h-18 min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border transition-[background-color,border-color,color,scale] duration-140 ease-diri active:scale-[0.96]',
            value === option ? 'border-transparent bg-primary text-primary-foreground' : 'border-border bg-surface-2 text-ink-secondary hover:bg-fill-hover hover:text-ink',
            className
          )}
        >
          <BlockerIcon value={option} className="size-6" />
          {label}
        </button>
      ))}
    </div>
  );
}
