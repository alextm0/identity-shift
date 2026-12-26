"use client";

import { memo, useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Collapse, DisclosureChevron } from "@/components/ui/disclosure";
import { Button } from "@/components/ui/button";
import { formatDay } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import type { DayHabit, DayMatch, DayPromise, DayPromiseState, DayRecord } from "@/use-cases/days";
import { FeelingMark } from "./feeling-mark";

const MARKS: Record<DayPromiseState, string> = {
  kept: "bg-hue",
  missed: "border border-ink-muted",
  unknown: "border border-dashed border-ink-muted/60",
  open: "bg-fill-active",
  skipped: "border border-ink-muted/40 bg-fill-hover",
};
const ANSWERS: Record<DayPromiseState, string> = { kept: "Kept", missed: "Not kept", unknown: "Missed, not logged", open: "Not this day", skipped: "Skipped" };
const answerOf = ({ avoid, state }: DayPromise, isToday: boolean) =>
  isToday && state === "open" ? "Open" : avoid && state === "missed" ? "It happened" : avoid && state === "kept" ? "Clean" : ANSWERS[state];

const HABIT_ANSWERS: Record<string, string> = { kept: "Kept", partly: "Partly", missed: "Not kept", skipped: "Skipped" };
const round = (value: number) => String(Math.round(value * 10) / 10);
function habitAnswer({ state, amount, goal, unit }: DayHabit) {
  const measured = amount !== null && (state === "tracked" || (goal ?? 1) > 1)
    ? [state !== "tracked" && goal ? `${round(amount)} of ${round(goal)}` : round(amount), unit === "count" ? null : unit].filter(Boolean).join(" ")
    : null;
  return [HABIT_ANSWERS[state], measured].filter(Boolean).join(", ");
}

/** "Slept 7.5 h, moved 35 min" */
function bodyLine(day: DayRecord) {
  return [
    day.sleepHours !== null && `slept ${round(day.sleepHours)} h`,
    day.exerciseMin !== null && `moved ${round(day.exerciseMin)} min`,
    day.meditationMin !== null && `meditated ${round(day.meditationMin)} min`,
    day.steps !== null && `${day.steps.toLocaleString("en")} steps`,
  ].filter(Boolean).join(", ").replace(/^./, (letter) => letter.toUpperCase());
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="diri-caption text-ink-secondary">{label}</dt>
      <dd className="diri-body wrap-anywhere whitespace-pre-line text-ink">{children}</dd>
    </div>
  );
}

function Answers({ title, items }: { title: string; items: { key: string; name: ReactNode; answer: string }[] }) {
  return (
    <div className="space-y-1.5">
      <h4 className="diri-caption text-ink-secondary">{title}</h4>
      <ul className="space-y-1.5">
        {items.map(({ key, name, answer }) => (
          <li key={key} className="diri-body flex items-start justify-between gap-4 text-ink">
            <span className="flex min-w-0 items-start gap-2.5 wrap-anywhere">{name}</span>
            <span className="shrink-0 text-right text-ink-secondary tabular-nums">{answer}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DayDetails({ day, isToday }: { day: DayRecord; isToday: boolean }) {
  const lines = [
    { label: "Win", text: day.win }, { label: "Proof", text: day.proof }, { label: "Noticed", text: day.noticed }, { label: "Note", text: day.note },
    { label: "What got in the way", text: day.blocker && day.blocker.replace(/_/g, " ").toLowerCase().replace(/^./, (l) => l.toUpperCase()) },
  ].filter((line) => line.text);
  const habitNotes = day.habits.filter((habit) => habit.note);
  return (
    <div className="space-y-5 px-4 pt-1 pb-4">
      {day.promises.length > 0 && (
        <Answers
          title="Promises"
          items={day.promises.map((promise) => ({
            key: promise.id,
            name: (
              <>
                <span data-hue={promise.color} aria-hidden className={cn("mt-1 size-3.5 shrink-0 rounded-[4px]", MARKS[promise.state])} />
                {promise.text}
              </>
            ),
            answer: answerOf(promise, isToday),
          }))}
        />
      )}
      {day.comments.length > 0 && (
        <div className="space-y-1.5">
          <h4 className="diri-caption text-ink-secondary">Comments</h4>
          <ul className="space-y-2">
            {day.comments.map((comment) => (
              <li key={comment.promise} data-hue={comment.color} className="border-l-2 border-hue pl-3">
                <p className="diri-caption wrap-anywhere text-ink-secondary">{comment.promise}</p>
                <p className="diri-body wrap-anywhere whitespace-pre-line text-ink">{comment.text}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {(lines.length > 0 || day.energy !== null) && (
        <dl className="space-y-3">
          {lines.map(({ label, text }) => <Line key={label} label={label}>{text}</Line>)}
          {day.energy !== null && <Line label="Energy">{day.energy} of 5</Line>}
        </dl>
      )}
      {day.feelings.length > 0 && (
        <div className="space-y-1.5">
          <h4 className="diri-caption text-ink-secondary">How you felt</h4>
          <ul className="space-y-4">
            {day.feelings.map((row, index) => (
              <li key={index} className="space-y-1">
                <p className="diri-body flex items-center gap-2.5 text-ink">
                  <FeelingMark words={row.feelings} />
                  <span className="min-w-0 flex-1 wrap-anywhere">{row.feelings.join(", ")}</span>
                  <span className="diri-caption shrink-0 tabular-nums text-ink-secondary">{row.time}</span>
                </p>
                {row.people.length + row.places.length + row.events.length > 0 && (
                  <p className="diri-caption wrap-anywhere text-ink-secondary">{[...row.people, ...row.places, ...row.events].join(", ")}</p>
                )}
                {row.note && <p className="diri-body wrap-anywhere whitespace-pre-line text-ink-secondary">{row.note}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {day.habits.length > 0 && (
        <div className="space-y-3">
          <Answers title="From Grit" items={day.habits.map((habit) => ({ key: habit.name, name: habit.name, answer: habitAnswer(habit) }))} />
          {habitNotes.map((habit) => (
            <p key={habit.name} className="diri-body wrap-anywhere whitespace-pre-line text-ink-secondary">{habit.name}: {habit.note}</p>
          ))}
        </div>
      )}
      {bodyLine(day) && <p className="diri-body text-ink-secondary">{bodyLine(day)}</p>}
      <Button asChild variant="outline">
        <Link href={`/dashboard/daily?date=${day.key}&from=days`} prefetch={false}>{day.logged ? "Edit this day" : "Write about this day"}</Link>
      </Button>
    </div>
  );
}

/** One line for the closed row: the person's own words when there are any. */
const headline = (day: DayRecord) => day.win ?? day.proof ?? day.noticed ?? day.note ?? day.comments[0]?.text ?? null;

interface DayRowProps {
  day: DayRecord;
  isToday: boolean;
  /** The words that were searched for, shown in place of the day's own line. */
  found?: DayMatch["found"];
}

function DateColumn({ day, quiet }: { day: string; quiet?: boolean }) {
  return (
    <span className="w-9 shrink-0 text-center">
      <span className={cn("diri-title block tabular-nums", quiet ? "text-ink-secondary" : "text-ink")}>{formatDay(day, "d")}</span>
      <span className="diri-micro block text-ink-secondary">{formatDay(day, "EEE")}</span>
    </span>
  );
}

function Marks({ day, label }: { day: DayRecord; label: string }) {
  return (
    <span role="img" aria-label={label} className="flex gap-1">
      {day.promises.map((promise) => (
        <span key={promise.id} data-hue={promise.color} className={cn("size-3.5 rounded-[4px]", MARKS[promise.state])} />
      ))}
    </span>
  );
}

/** A day about which nothing is known. There is nothing to open, so it leads to where it is written. */
export const EmptyDayRow = memo(function EmptyDayRow({ day }: { day: DayRecord }) {
  const owed = !day.off && day.promises.some((p) => p.state === "unknown" || p.state === "missed");
  return (
    <li className="[contain-intrinsic-size:auto_64px] [content-visibility:auto]">
      <Link
        href={`/dashboard/daily?date=${day.key}&from=days`}
        prefetch={false}
        className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors duration-140 hover:bg-fill-hover focus-visible:rounded-2xl focus-visible:-outline-offset-2"
      >
        <DateColumn day={day.key} quiet />
        <span className="diri-body min-w-0 flex-1 text-ink-secondary">{day.off ? "Day off" : owed ? "Not logged" : "Nothing written"}</span>
        {owed && <Marks day={day} label="Missed" />}
        <Plus className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden />
      </Link>
    </li>
  );
});

/** A day on one row. It opens in place. */
export const DayRow = memo(function DayRow({ day, isToday, found }: DayRowProps) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const words = [...new Set(day.feelings.flatMap((row) => row.feelings))];
  const habits = day.habits.map((habit) => habit.name).join(", ");
  const line = headline(day);
  // A wide screen has room for one more of the person's own lines beside it
  const beside = line ? [day.noticed, day.proof].find((words) => words && words !== line) : null;
  const small = [words.length === 0 && !line ? bodyLine(day) : null, !line && words.length === 0 ? habits : null].filter(Boolean).join(". ");

  return (
    <li className="[contain-intrinsic-size:auto_64px] [content-visibility:auto]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
        className="flex min-h-14 w-full items-start gap-3 px-4 py-3 text-left transition-colors duration-140 hover:bg-fill-hover focus-visible:rounded-2xl focus-visible:-outline-offset-2"
      >
        <DateColumn day={day.key} />
        <span className="min-w-0 flex-1 space-y-1">
          {found ? (
            <span className="diri-body block wrap-anywhere text-ink-secondary">
              {found[0]}<mark className="rounded-[4px] bg-fill-active px-0.5 text-ink">{found[1]}</mark>{found[2]}
            </span>
          ) : (
            <>
              {line && <span className="diri-body line-clamp-2 wrap-anywhere text-ink">{line}</span>}
              {words.length > 0 && (
                <span className="diri-body flex items-center gap-2 text-ink-secondary">
                  <FeelingMark words={words} />
                  <span className="truncate">{words.join(", ")}</span>
                </span>
              )}
              {small && <span className="diri-body block truncate text-ink-secondary">{small}</span>}
              {!line && words.length === 0 && !small && (
                <span className="diri-body block text-ink-secondary">{day.off && day.promises.length === 0 && day.energy === null ? "Day off" : isToday && !day.logged ? "Today, nothing yet" : countKept(day)}</span>
              )}
            </>
          )}
        </span>
        {beside && !found && <span className="diri-body line-clamp-2 hidden w-2/5 shrink-0 wrap-anywhere text-ink-secondary lg:block">{beside}</span>}
        <span className="flex h-6 shrink-0 items-center justify-end gap-2 lg:w-20">
          {day.promises.length > 0 && <Marks day={day} label={countKept(day)} />}
          <DisclosureChevron open={open} />
        </span>
      </button>
      <Collapse id={id} open={open}><DayDetails day={day} isToday={isToday} /></Collapse>
    </li>
  );
});

function countKept({ promises, energy }: DayRecord) {
  if (promises.length === 0) return energy === null ? "Logged" : `Energy ${energy} of 5`;
  const counted = promises.filter((p) => p.state !== "skipped");
  if (counted.length === 0) return "Skipped";
  return `${counted.filter((p) => p.state === "kept").length} of ${counted.length} kept`;
}
