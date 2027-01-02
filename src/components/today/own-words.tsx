import Link from 'next/link';
import { Quote } from 'lucide-react';

/** The end of Today: the reason the person wrote for this year. */
export function OwnWords({ why, goal }: { why: string; goal: string }) {
  return (
    <Link href="/dashboard/year" className="diri-surface-2 diri-focus flex items-start gap-3 rounded-2xl p-4 transition-colors duration-140 hover:bg-fill-hover">
      <Quote className="mt-0.5 size-4 shrink-0 fill-current text-primary" strokeWidth={0} aria-hidden />
      <span className="min-w-0">
        <span className="diri-body block wrap-anywhere text-pretty text-ink">{why}</span>
        <span className="diri-caption mt-0.5 block wrap-anywhere text-ink-secondary">{goal}</span>
      </span>
    </Link>
  );
}

