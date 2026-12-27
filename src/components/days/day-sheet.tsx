"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Pencil, Plus, TreePalm } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDay } from "@/lib/date-utils";
import { isEmptyDay, ringOf, type DayRecord } from "@/use-cases/days";
import { DayDetails } from "./day-details";
import { DayRing } from "./day-ring";

/** In a few words, for the sheet and for screen readers. */
export function dayState(day: DayRecord) {
  const { kept, due } = ringOf(day);
  if (isEmptyDay(day)) return day.off ? "Day off" : due > 0 ? "Not logged" : "Nothing written";
  if (due > 0) return `${kept} of ${due} kept`;
  return day.off ? "Day off" : "Nothing owed";
}

/** The ring of one day with its number, as every page about days shows it. */
export function RecordRing({ day, isToday, className }: { day: DayRecord; isToday?: boolean; className?: string }) {
  const { kept, due } = ringOf(day);
  return (
    <DayRing kept={kept} due={due} isToday={isToday} written={day.logged} quiet={due === 0 && !day.logged} className={className}>
      {formatDay(day.key, "d")}
      {day.off && <TreePalm className="absolute -right-0.5 -bottom-0.5 size-4 rounded-full bg-surface-2 text-status-waiting-ink" strokeWidth={2} aria-hidden />}
    </DayRing>
  );
}

interface DaySheetProps {
  /** The days that can be leafed through, in any order. */
  days: DayRecord[];
  /** YYYY-MM-DD, or null when it is closed. */
  open: string | null;
  onOpen: (key: string | null) => void;
  today: string;
  /** The page to come back to after an edit. */
  from: "days" | "week" | "month";
}

/** One day, the same wherever it was tapped. The arrows lead to the days beside it. */
export function DaySheet({ days, open, onOpen, today, from }: DaySheetProps) {
  // The day stays drawn while the sheet closes
  const [last, setLast] = useState(open);
  if (open && open !== last) setLast(open);
  const sorted = useMemo(() => [...days].sort((a, b) => a.key.localeCompare(b.key)), [days]);
  const index = sorted.findIndex((day) => day.key === (open ?? last));
  const day = sorted[index];
  if (!day) return null;
  const [before, after] = [sorted[index - 1], sorted[index + 1]];
  const isEmpty = isEmptyDay(day);

  return (
    <Dialog open={open !== null} onOpenChange={(next) => !next && onOpen(null)}>
      <DialogContent
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
        onKeyDown={(event) => {
          const next = event.key === "ArrowLeft" ? before : event.key === "ArrowRight" ? after : null;
          if (next) onOpen(next.key);
        }}
      >
        <DialogHeader className="flex-row items-center gap-3">
          <RecordRing day={day} isToday={day.key === today} className="diri-title size-12" />
          <div className="min-w-0">
            <DialogTitle>{day.key === today ? "Today" : formatDay(day.key, "EEEE, MMMM d")}</DialogTitle>
            <DialogDescription className="tabular-nums">{dayState(day)}</DialogDescription>
          </div>
        </DialogHeader>

        <DayDetails day={day} isToday={day.key === today} />

        <div className="flex items-center gap-2">
          <Button type="button" variant="secondary" size="icon" aria-label="The day before" disabled={!before} onClick={() => onOpen(before.key)} className="size-11 rounded-full">
            <ChevronLeft className="size-5" strokeWidth={1.75} aria-hidden />
          </Button>
          <Button asChild size="lg" variant={isEmpty ? "default" : "outline"} className="flex-1 rounded-full">
            <Link href={`/dashboard/daily?date=${day.key}&from=${from}`} prefetch={false}>
              {isEmpty ? <Plus className="size-4" strokeWidth={2} aria-hidden /> : <Pencil className="size-4" strokeWidth={1.75} aria-hidden />}
              {isEmpty ? "Write" : "Edit"}
            </Link>
          </Button>
          <Button type="button" variant="secondary" size="icon" aria-label="The day after" disabled={!after} onClick={() => onOpen(after.key)} className="size-11 rounded-full">
            <ChevronRight className="size-5" strokeWidth={1.75} aria-hidden />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
