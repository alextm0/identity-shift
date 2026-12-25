import Link from "next/link";
import { ChevronRight } from "lucide-react";

interface WeekRowsProps {
  /** The change chosen in the last weekly review. */
  change: string | null;
  isReviewDue: boolean;
  /** What is still open at the turn of the year, such as "plan 2027". */
  turning?: string;
}

/** What waits and is not a promise: the chosen change, on Sunday the look back, and at the turn of the year what is left of it. */
export function WeekRows({ change, isReviewDue, turning }: WeekRowsProps) {
  const rows = [
    change && { href: "/dashboard/weekly", label: "Your change this week", text: change },
    isReviewDue && { href: "/dashboard/weekly/review", label: "A few short questions", text: "Look back at your week" },
    turning && { href: "/dashboard/year", label: "The year is turning", text: `Still to do: ${turning}` },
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
