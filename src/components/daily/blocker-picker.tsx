import { BLOCKERS, type BlockerTag } from '@/lib/blockers';
import { cn } from '@/lib/utils';

interface BlockerPickerProps {
  labelledBy: string;
  value: BlockerTag | null;
  onChange: (value: BlockerTag | null) => void;
  className?: string;
}

/** What got in the way, one tap. A second tap on the same one takes it back. */
export function BlockerPicker({ labelledBy, value, onChange, className }: BlockerPickerProps) {
  return (
    <div role="group" aria-labelledby={labelledBy} className="grid grid-cols-4 gap-1.5">
      {BLOCKERS.map(({ value: option, label }) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          onClick={() => onChange(value === option ? null : option)}
          className={cn(
            'diri-caption diri-focus h-11 min-w-0 rounded-lg border transition-colors duration-140 md:diri-body md:h-[var(--control-h)]',
            value === option ? 'border-transparent bg-fill-active text-ink' : 'border-border text-ink-secondary hover:bg-fill-hover hover:text-ink',
            className
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
