import type { ReactNode } from "react";
import { BadgeCheck, Check, Dumbbell, Footprints, Leaf, Lightbulb, Minus, Moon, StickyNote, Trophy, X, type LucideIcon } from "lucide-react";
import { BlockerIcon, blockerLabel } from "@/components/daily/blocker-icon";
import { cn } from "@/lib/utils";
import type { DayHabit, DayPromise, DayPromiseState, DayRecord } from "@/use-cases/days";
import { ENERGY_WORDS, EnergyBattery } from "./energy-battery";
import { FeelingMark } from "./feeling-mark";
import { PromiseChip } from "./promise-chip";

const ANSWERS: Record<DayPromiseState, string> = { kept: "Kept", missed: "Not kept", unknown: "Missed, not logged", open: "Not this day", skipped: "Skipped" };
export const answerOf = ({ avoid, state }: Pick<DayPromise, "avoid" | "state">, isToday: boolean) =>
  isToday && state === "open" ? "Open" : avoid && state === "missed" ? "It happened" : avoid && state === "kept" ? "Clean" : ANSWERS[state];

const HABIT_ANSWERS: Record<string, string> = { kept: "Kept", partly: "Partly", missed: "Not kept", skipped: "Skipped" };
const round = (value: number) => String(Math.round(value * 10) / 10);
function habitAnswer({ state, amount, goal, unit }: DayHabit) {
  const measured = amount !== null && (state === "tracked" || (goal ?? 1) > 1)
    ? [state !== "tracked" && goal ? `${round(amount)} of ${round(goal)}` : round(amount), unit === "count" ? null : unit].filter(Boolean).join(" ")
    : null;
  return [HABIT_ANSWERS[state], measured].filter(Boolean).join(", ");
}

/** What the body did that day, each number with its picture. */
export function bodyFacts(day: DayRecord): { label: string; icon: LucideIcon; value: string }[] {
  return [
    ...(day.sleepHours !== null ? [{ label: "Slept", icon: Moon, value: `${round(day.sleepHours)} h` }] : []),
    ...(day.exerciseMin !== null ? [{ label: "Moved", icon: Dumbbell, value: `${round(day.exerciseMin)} min` }] : []),
    ...(day.meditationMin !== null ? [{ label: "Meditated", icon: Leaf, value: `${round(day.meditationMin)} min` }] : []),
    ...(day.steps !== null ? [{ label: "Steps", icon: Footprints, value: day.steps.toLocaleString("en") }] : []),
  ];
}

function Line({ label, icon, children }: { label: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <dt className="flex h-[23px] w-10 shrink-0 items-center justify-center text-ink-secondary">{icon}<span className="sr-only">{label}</span></dt>
      <dd className="diri-body min-w-0 flex-1 wrap-anywhere whitespace-pre-line text-ink">{children}</dd>
    </div>
  );
}

const WORDS: { key: "win" | "noticed" | "proof" | "note"; label: string; icon: LucideIcon }[] = [
  { key: "win", label: "Win", icon: Trophy },
  { key: "noticed", label: "Noticed", icon: Lightbulb },
  { key: "proof", label: "Proof", icon: BadgeCheck },
  { key: "note", label: "Note", icon: StickyNote },
];

/** Everything that is known about one day. Only what is there takes a place. */
export function DayDetails({ day, isToday }: { day: DayRecord; isToday: boolean }) {
  const comments = new Map(day.comments.map((comment) => [comment.promise, comment]));
  const loose = day.comments.filter((comment) => !day.promises.some((promise) => promise.text === comment.promise));
  const hasLines = day.energy !== null || day.blocker || WORDS.some(({ key }) => day[key]);
  const facts = bodyFacts(day);
  return (
    <>
      {day.promises.length > 0 && (
        <ul aria-label="Promises" className="flex flex-col gap-3">
          {day.promises.map((promise) => (
            <li key={promise.id} data-hue={promise.color} className="flex items-start gap-3">
              <PromiseChip color={promise.color} icon={promise.icon} state={promise.state} size="md" />
              <div className="min-w-0 flex-1 py-2">
                <p className={cn("diri-body wrap-anywhere", promise.state === "kept" ? "text-ink" : "text-ink-secondary")}>{promise.text}</p>
                {comments.has(promise.text) && <p className="diri-body wrap-anywhere whitespace-pre-line text-ink-secondary">{comments.get(promise.text)!.text}</p>}
              </div>
              <span className="flex h-10 shrink-0 items-center">
                {promise.state === "kept" ? <Check className="size-5 text-hue" strokeWidth={3} aria-hidden />
                  : promise.state === "missed" || (promise.state === "unknown" && !promise.avoid) ? <X className="size-5 text-ink-muted" strokeWidth={2} aria-hidden />
                    : <Minus className="size-5 text-ink-muted" strokeWidth={2} aria-hidden />}
                <span className="sr-only">{answerOf(promise, isToday)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}

      {hasLines && (
        <dl className="flex flex-col gap-3">
          {day.energy !== null && <Line label="Energy" icon={<EnergyBattery level={day.energy} />}>{ENERGY_WORDS[day.energy - 1]}</Line>}
          {WORDS.map(({ key, label, icon: Icon }) => day[key] && (
            <Line key={key} label={label} icon={<Icon className="size-5" strokeWidth={1.75} aria-hidden />}>{day[key]}</Line>
          ))}
          {day.blocker && <Line label="What got in the way" icon={<BlockerIcon value={day.blocker} className="size-5" />}>In the way: {blockerLabel(day.blocker).toLowerCase()}</Line>}
        </dl>
      )}

      {loose.length > 0 && (
        <ul aria-label="Comments" className="flex flex-col gap-2">
          {loose.map((comment) => (
            <li key={comment.promise} data-hue={comment.color} className="border-l-2 border-hue pl-3">
              <p className="diri-caption wrap-anywhere text-ink-secondary">{comment.promise}</p>
              <p className="diri-body wrap-anywhere whitespace-pre-line text-ink">{comment.text}</p>
            </li>
          ))}
        </ul>
      )}

      {day.feelings.length > 0 && (
        <ul aria-label="How you felt" className="flex flex-col gap-3">
          {day.feelings.map((row, index) => (
            <li key={index} className="flex items-start gap-3">
              <span className="flex h-[23px] w-10 shrink-0 items-center justify-center"><FeelingMark words={row.feelings} className="size-4" /></span>
              <div className="min-w-0 flex-1">
                <p className="diri-body flex items-baseline justify-between gap-3 text-ink">
                  <span className="min-w-0 wrap-anywhere">{row.feelings.join(", ")}</span>
                  <span className="diri-caption shrink-0 tabular-nums text-ink-secondary">{row.time}</span>
                </p>
                {row.people.length + row.places.length + row.events.length > 0 && (
                  <p className="diri-caption wrap-anywhere text-ink-secondary">{[...row.people, ...row.places, ...row.events].join(", ")}</p>
                )}
                {row.note && <p className="diri-body wrap-anywhere whitespace-pre-line text-ink-secondary">{row.note}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}

      {day.habits.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <h3 className="diri-caption text-ink-secondary">From Grit</h3>
          <ul className="flex flex-col gap-1.5">
            {day.habits.map((habit) => (
              <li key={habit.name}>
                <p className="diri-body flex items-start justify-between gap-4 text-ink">
                  <span className="min-w-0 wrap-anywhere">{habit.name}</span>
                  <span className="shrink-0 text-right tabular-nums text-ink-secondary">{habitAnswer(habit)}</span>
                </p>
                {habit.note && <p className="diri-body wrap-anywhere whitespace-pre-line text-ink-secondary">{habit.note}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {facts.length > 0 && (
        <ul className="flex flex-wrap gap-x-5 gap-y-2">
          {facts.map(({ label, icon: Icon, value }) => (
            <li key={label} className="diri-body flex items-center gap-1.5 tabular-nums text-ink">
              <Icon className="size-4 text-ink-secondary" strokeWidth={1.75} aria-hidden />
              <span className="sr-only">{label}: </span>{value}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
