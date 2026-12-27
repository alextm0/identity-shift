import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PeriodNavProps {
  unit: "week" | "month";
  /** Null where there is nothing more to see. */
  before: string | null;
  after: string | null;
}

/** One step back or on, beside the title. */
export function PeriodNav({ unit, before, after }: PeriodNavProps) {
  const base = unit === "week" ? "/dashboard/weekly" : "/dashboard/monthly";
  const step = (key: string | null, label: string, Icon: typeof ChevronLeft) => key ? (
    <Button asChild variant="secondary" size="icon" className="size-11 rounded-full md:size-9">
      <Link href={`${base}?${unit}=${key}`} aria-label={label}><Icon className="size-5" strokeWidth={1.75} aria-hidden /></Link>
    </Button>
  ) : (
    <Button type="button" variant="secondary" size="icon" aria-label={label} disabled className="size-11 rounded-full md:size-9">
      <Icon className="size-5" strokeWidth={1.75} aria-hidden />
    </Button>
  );
  if (!before && !after) return null;
  return (
    <nav aria-label={`Other ${unit}s`} className="flex gap-2">
      {step(before, `The ${unit} before`, ChevronLeft)}
      {step(after, `The ${unit} after`, ChevronRight)}
    </nav>
  );
}
