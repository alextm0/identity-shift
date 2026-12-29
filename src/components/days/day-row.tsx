"use client";

import { memo } from "react";
import Link from "next/link";
import { Plus, Trophy } from "lucide-react";
import { formatDay } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import { isEmptyDay, type DayMatch, type DayRecord } from "@/use-cases/days";
import { bodyFacts } from "./day-details";
import { dayState, RecordRing } from "./day-sheet";
import { EnergyBattery, ENERGY_WORDS } from "./energy-battery";
import { FeelingMark } from "./feeling-mark";
import { PromiseChip } from "./promise-chip";

const ROW = "group flex w-full items-start gap-3 px-3 py-3 text-left transition-colors duration-140 hover:bg-fill-hover focus-visible:rounded-2xl focus-visible:-outline-offset-2 md:px-4";
/** Far down the list, a day is drawn when it comes near. */
const LATER = "[contain-intrinsic-size:auto_64px] [content-visibility:auto]";

/** The person's own words come first, then how they felt, then what was counted. */
function Words({ day }: { day: DayRecord }) {
  const line = day.noticed ?? day.proof ?? day.note ?? day.comments[0]?.text ?? null;
  const feelings = [...new Set(day.feelings.flatMap((row) => row.feelings))];
  const facts = bodyFacts(day);
  return (
    <>
      {day.win && (
        <span className="diri-body flex gap-2 text-ink">
          <Trophy className="mt-1 size-4 shrink-0 text-status-waiting-ink" strokeWidth={2} aria-label="Win" />
          <span className="line-clamp-2 min-w-0 wrap-anywhere">{day.win}</span>
        </span>
      )}
      {!day.win && line && <span className="diri-body line-clamp-2 wrap-anywhere text-ink-secondary">{line}</span>}
      {feelings.length > 0 && (
        <span className="diri-body flex items-center gap-2 text-ink-secondary">
          <FeelingMark words={feelings} />
          <span className="truncate">{feelings.join(", ")}</span>
        </span>
      )}
      {!day.win && !line && feelings.length === 0 && facts.length > 0 && (
        <span className="diri-body flex flex-wrap gap-x-4 text-ink-secondary">
          {facts.map(({ label, icon: Icon, value }) => (
            <span key={label} className="flex items-center gap-1.5 tabular-nums"><Icon className="size-4" strokeWidth={1.75} aria-label={label} />{value}</span>
          ))}
        </span>
      )}
      {!day.win && !line && feelings.length === 0 && facts.length === 0 && day.habits.length > 0 && (
        <span className="diri-body block truncate text-ink-secondary">{day.habits.map((habit) => habit.name).join(", ")}</span>
      )}
    </>
  );
}

interface DayRowProps {
  day: DayRecord;
  isToday: boolean;
  /** The words that were searched for, shown in place of the day's own line. */
  found?: DayMatch["found"];
  onOpen: (key: string) => void;
}

/** One day: its ring, what was kept as pictures, and the person's own line. A tap shows all of it. */
export const DayRow = memo(function DayRow({ day, isToday, found, onOpen }: DayRowProps) {
  const name = isToday ? "Today" : formatDay(day.key, "EEEE");
  const spoken = `${formatDay(day.key, "EEEE, MMMM d")}: ${dayState(day)}`;

  // Nothing is known about it, so it leads to where it is written
  if (isEmptyDay(day) && !found) {
    return (
      <li className={LATER}>
        <Link href={`/dashboard/daily?date=${day.key}&from=days`} prefetch={false} aria-label={spoken} className={cn(ROW, "items-center")}>
          <RecordRing day={day} isToday={isToday} />
          <span className={cn("diri-body min-w-0 flex-1", isToday ? "text-ink" : "text-ink-muted")}>{name}</span>
          <Plus className="mr-1.5 size-4 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden />
        </Link>
      </li>
    );
  }

  return (
    <li className={LATER}>
      <button type="button" aria-haspopup="dialog" onClick={() => onOpen(day.key)} className={ROW}>
        <RecordRing day={day} isToday={isToday} />
        <span className="min-w-0 flex-1 flex flex-col gap-1">
          <span className="flex min-h-10 items-center justify-between gap-3">
            <span className="diri-body shrink-0 font-medium text-ink">{name}<span className="sr-only">, {spoken}</span></span>
            <span className="flex flex-wrap items-center justify-end gap-1.5">
              {day.promises.map((promise) => <PromiseChip key={promise.id} color={promise.color} icon={promise.icon} state={promise.state} />)}
              {day.energy !== null && (
                <span className="ml-1 flex items-center">
                  <EnergyBattery level={day.energy} className="h-6" />
                  <span className="sr-only">Energy: {ENERGY_WORDS[day.energy - 1]}</span>
                </span>
              )}
            </span>
          </span>
          {found ? (
            <span className="diri-body block wrap-anywhere text-ink-secondary">
              {found[0]}<mark className="rounded-[4px] bg-fill-active px-0.5 text-ink">{found[1]}</mark>{found[2]}
            </span>
          ) : <Words day={day} />}
        </span>
      </button>
    </li>
  );
});
