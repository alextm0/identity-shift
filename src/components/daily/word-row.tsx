import type { ComponentProps, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface WordRowProps extends Omit<ComponentProps<'textarea'>, 'id'> {
  id: string;
  icon: LucideIcon;
  label: string;
  /** Beside the field, such as a way to take it off. */
  children?: ReactNode;
}

/** One line to write, led by its picture. Several stand together on one card. */
export function WordRow({ id, icon: Icon, label, className, children, ...props }: WordRowProps) {
  return (
    <div className="flex items-start gap-1 px-2 has-[textarea:focus-visible]:rounded-2xl has-[textarea:focus-visible]:outline-2 has-[textarea:focus-visible]:-outline-offset-2 has-[textarea:focus-visible]:outline-(--focus-ring-solid)">
      <label htmlFor={id} className="flex h-13 w-10 shrink-0 cursor-text items-center justify-center text-ink-secondary">
        <Icon className="size-5" strokeWidth={1.75} aria-hidden />
        <span className="sr-only">{label}</span>
      </label>
      <textarea
        id={id}
        rows={1}
        autoComplete="off"
        placeholder={label}
        // 17px on a phone: under 16px iOS zooms the page. The margin keeps a field that gets focus clear of the button below
        className={cn('field-sizing-content max-h-60 min-h-13 min-w-0 flex-1 resize-none bg-transparent px-1 py-3.5 text-[17px] leading-6 text-ink outline-none max-md:scroll-mb-32 md:text-[14.5px]', className)}
        {...props}
      />
      {children}
    </div>
  );
}

export const WORD_CARD = 'diri-surface-2 divide-y divide-border overflow-hidden rounded-2xl';
