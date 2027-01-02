import type { PromiseColor } from '@/lib/promise-look';
import { cn } from '@/lib/utils';

/** One part for each thing that counts, filled when it is kept. */
export function Segments({ parts, className }: { parts: { id: string; color?: PromiseColor; kept: boolean }[]; className?: string }) {
  return (
    <span aria-hidden className={cn('flex gap-1', className)}>
      {parts.map((part) => (
        <span key={part.id} data-hue={part.color} className="h-2 flex-1 overflow-hidden rounded-full bg-fill-active">
          <span className={cn('block h-full origin-left rounded-full transition-transform duration-500 ease-diri', part.color ? 'bg-hue' : 'bg-status-active', !part.kept && 'scale-x-0')} />
        </span>
      ))}
    </span>
  );
}
