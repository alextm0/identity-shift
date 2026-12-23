import Link from "next/link";
import { ChevronRight } from "lucide-react";

interface WeekRowsProps {
  /** The change chosen in the last weekly review. */
  change: string | null;
  isReviewDue: boolean;
}

/** What belongs to this week and not to a promise: the chosen change, and on Sunday the look back. */
export function WeekRows({ change, isReviewDue }: WeekRowsProps) {
  const rows = [
    change && { href: "/dashboard/weekly", label: "Your change this week", text: change },
    isReviewDue && { href: "/dashboard/weekly/review", label: "A few short questions", text: "Look back at your week" },
  ].filter((row) => !!row);
  if (rows.length === 0) return null;
  return (
    <ul className="diri-surface-2 divide-y divide-border overflow-hidden rounded-2xl">
      {rows.map((row) => (
        <li key={row.href}>
          <Link
            href={row.href}
            className="flex items-center justify-between gap-4 px-4 py-3 transition-colors duration-140 hover:bg-fill-hover focus-visible:-outline-offset-2"
          >
            <span className="min-w-0">
              <span className="diri-caption block text-ink-secondary">{row.label}</span>
              <span className="diri-body block wrap-anywhere text-ink">{row.text}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
