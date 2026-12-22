"use client";

import { useRouter } from "next/navigation";
import { eachMonthOfInterval, format, isValid, parse } from "date-fns";
import { usePersonNow } from "@/components/layout/person-now";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { MonthlyReview } from "@/lib/types";

const MONTH = "yyyy-MM";

const monthLabel = (month: string) => {
  const date = parse(month, MONTH, new Date());
  return isValid(date) ? format(date, "MMMM yyyy") : month;
};

interface MonthSelectProps {
  month: string;
  experimentStart: Date;
  reviews: MonthlyReview[];
}

/** Every month since the running experiment began, and every month that already has a review. */
export function MonthSelect({ month, experimentStart, reviews }: MonthSelectProps) {
  const router = useRouter();
  const now = usePersonNow();
  const start = new Date(experimentStart);
  const reviewed = new Set(reviews.map((r) => r.month));
  const months = new Set([
    format(now, MONTH),
    ...(start <= now ? eachMonthOfInterval({ start, end: now }).map((d) => format(d, MONTH)) : []),
    ...reviewed,
  ]);

  return (
    <Select value={month} onValueChange={(next) => router.push(`/dashboard/monthly?month=${next}`)}>
      <SelectTrigger aria-label="Month" className="w-60">
        <SelectValue>{monthLabel(month)}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {[...months].filter(Boolean).sort((a, b) => b.localeCompare(a)).map((m) => (
          <SelectItem key={m} value={m}>
            {monthLabel(m)}
            {reviewed.has(m) && <span className="diri-caption text-ink-secondary">, reviewed</span>}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
