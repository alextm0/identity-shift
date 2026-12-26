import Link from "next/link";
import { CalendarDays, ChevronRight, Repeat2 } from "lucide-react";

interface WeekRowsProps {
  /** The change chosen in the last weekly review. */
  change: string | null;
  isReviewDue: boolean;
}

/** What waits and is not a promise: the change chosen for this week, and on Sunday the look back. */
export function WeekRows({ change, isReviewDue }: WeekRowsProps) {
  const rows = [
    change && { href: "/dashboard/weekly", icon: Repeat2, text: change, spoken: "Your change this week: " },
    isReviewDue && { href: "/dashboard/weekly/review", icon: CalendarDays, text: "Look back at your week", spoken: "" },
  ].filter((row) => !!row);
  if (rows.length === 0) return null;
  return (
    <ul className="diri-surface-2 divide-y divide-border overflow-hidden rounded-2xl">
      {rows.map(({ href, icon: Icon, text, spoken }) => (
        <li key={href}>
          <Link
            href={href}
            className="flex min-h-14 items-center gap-3 px-4 py-2.5 transition-colors duration-140 hover:bg-fill-hover focus-visible:-outline-offset-2"
          >
            <Icon className="size-5 shrink-0 text-link" strokeWidth={1.75} aria-hidden />
            <span className="diri-body min-w-0 flex-1 wrap-anywhere text-ink"><span className="sr-only">{spoken}</span>{text}</span>
            <ChevronRight className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
