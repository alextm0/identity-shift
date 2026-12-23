"use client";

import { useRouter } from "next/navigation";
import { format, isValid, parse } from "date-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/** "December 2026" */
const monthLabel = (month: string) => {
  const date = parse(month, "yyyy-MM", new Date(2000, 0, 1));
  return isValid(date) ? format(date, "MMMM yyyy") : month;
};

interface MonthSelectProps {
  /** YYYY-MM */
  month: string;
  /** The ones to choose from, the latest first. */
  months: string[];
  rated: string[];
}

export function MonthSelect({ month, months, rated }: MonthSelectProps) {
  const router = useRouter();
  return (
    <Select value={month} onValueChange={(next) => router.push(`/dashboard/monthly?month=${next}`)}>
      <SelectTrigger aria-label="Month" className="w-60">
        <SelectValue>{monthLabel(month)}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {months.map((m) => (
          <SelectItem key={m} value={m}>
            {monthLabel(m)}
            {rated.includes(m) && <span className="diri-caption text-ink-secondary">, rated</span>}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
