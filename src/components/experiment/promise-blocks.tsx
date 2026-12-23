"use client";

import { useId, useState } from "react";
import { Check, Plus } from "lucide-react";
import { LookPicker, PROMISE_VIEW_LABELS } from "@/components/today/look-picker";
import { PromiseIcon } from "@/components/today/promise-icon";
import { Button } from "@/components/ui/button";
import { Disclosure } from "@/components/ui/disclosure";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { GoalSelect } from "@/components/year/goal-select";
import { PROMISE_VIEWS, promiseLook, type PromiseView } from "@/lib/promise-look";
import { cn } from "@/lib/utils";
import { MAX_AMOUNT, MAX_CUE, MAX_GROUP, MAX_UNIT, PromiseType, type CreatePromiseData } from "@/lib/validators";
import { howOften, isAvoid } from "@/use-cases/commitments";
import { PROMISE_GROUPS } from "@/use-cases/groups";
import type { GoalChoice } from "@/use-cases/year";

export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const WEEKDAYS = [1, 2, 3, 4, 5];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** A promise while it is being put together. Only the words are needed, everything else has a default. */
export type PromiseDraft = CreatePromiseData & { goalId?: string | null };

export const newPromise = (): PromiseDraft => ({ text: "", kind: "do", type: PromiseType.DAILY, scheduleDays: EVERY_DAY });

export const promiseProblem = (promise: PromiseDraft): string | null =>
  promise.text.trim().length < 3 ? "Write what you promise."
    : promise.type === PromiseType.DAILY && !promise.scheduleDays?.length ? "Choose at least one day." : null;

type DayChoice = "every" | "chosen" | "times";
const dayChoice = ({ type, scheduleDays }: PromiseDraft): DayChoice =>
  type === PromiseType.WEEKLY ? "times" : scheduleDays?.length === 7 ? "every" : "chosen";

/** The card as it will stand on Today, filled in while the blocks are chosen. */
export function PromisePreview({ promise, index, goal }: { promise: PromiseDraft; index: number; goal?: string }) {
  const look = promiseLook(promise, index);
  const avoid = isAvoid(promise);
  return (
    <div data-hue={look.color} className="diri-hue-card flex items-start gap-3 rounded-2xl border p-4">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-hue/18 text-hue">
        <PromiseIcon name={look.icon} className="size-5.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn("diri-title wrap-anywhere", promise.text.trim() ? "text-ink" : "text-ink-secondary")}>
          {promise.text.trim() || (avoid ? "What you want to avoid" : "What you will do")}
        </p>
        <p className="diri-caption mt-0.5 text-ink-secondary">{avoid && "Avoid. "}{howOften(promise)}{promise.target ? `, ${promise.target} ${promise.unit ?? ""}` : ""}</p>
        {promise.cue?.trim() && <p className="diri-caption wrap-anywhere text-ink">{promise.cue}</p>}
        {goal && <p className="diri-caption wrap-anywhere text-ink-secondary">For: {goal}</p>}
      </div>
      {avoid ? (
        <span aria-hidden className="diri-caption flex h-9 shrink-0 items-center rounded-full border border-border-strong px-3 text-ink">It happened</span>
      ) : (
        <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-hue text-ink">
          <Plus className="size-6" strokeWidth={2} />
        </span>
      )}
    </div>
  );
}

interface PromiseBlocksProps {
  value: PromiseDraft;
  onChange: (value: PromiseDraft) => void;
  /** Its place in the experiment, which picks the colour until the person does. */
  index: number;
  /** Yearly goals to choose from. Left out where the goal is chosen elsewhere. */
  choices?: GoalChoice[];
  placeholder?: string;
  /** Promises from before that a new one may continue. */
  earlier?: EarlierPromise[];
}

export type EarlierPromise = CreatePromiseData & { seriesId: string };

function EarlierChoice({ chosen, detail, onClick, children }: { chosen: boolean; detail?: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={chosen}
      onClick={onClick}
      className="diri-body diri-focus flex min-h-11 w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-fill-hover active:bg-fill-pressed"
    >
      <span className="min-w-0 flex-1">
        <span className="block wrap-anywhere text-ink">{children}</span>
        {detail && <span className="diri-caption block text-ink-secondary">{detail}</span>}
      </span>
      <Check className={cn("size-4 shrink-0 text-primary", !chosen && "invisible")} strokeWidth={2.5} aria-hidden />
    </button>
  );
}

/** One promise, put together from blocks. */
export function PromiseBlocks({ value, onChange, index, choices = [], placeholder, earlier = [] }: PromiseBlocksProps) {
  const id = useId();
  const avoid = isAvoid(value);
  const look = promiseLook(value, index);
  const days = dayChoice(value);
  const set = (change: Partial<PromiseDraft>) => onChange({ ...value, ...change });
  // Only a new one can be joined to an earlier one: a saved one already has its record
  const offered = value.id ? [] : earlier;
  const continued = offered.find((e) => e.seriesId === value.seriesId);

  const setDays = (choice: DayChoice) => {
    if (choice === "times") set({ type: PromiseType.WEEKLY, weeklyTarget: value.weeklyTarget ?? 3, scheduleDays: undefined });
    else set({ type: PromiseType.DAILY, weeklyTarget: undefined, scheduleDays: choice === "every" ? EVERY_DAY : WEEKDAYS });
  };
  const toggleDay = (day: number) => {
    const chosen = value.scheduleDays ?? [];
    set({ scheduleDays: chosen.includes(day) ? chosen.filter((d) => d !== day) : [...chosen, day] });
  };

  return (
    <div className="space-y-3">
      <Segmented<"do" | "avoid">
        label="Kind of promise"
        value={avoid ? "avoid" : "do"}
        options={[{ value: "do", label: "Do it" }, { value: "avoid", label: "Avoid it" }]}
        onChange={(kind) => set({
          kind,
          // What is avoided has days, not a number of times, and nothing to count
          ...(kind === "avoid" && { target: null, unit: "" }),
          ...(kind === "avoid" && value.type === PromiseType.WEEKLY && { type: PromiseType.DAILY, scheduleDays: EVERY_DAY, weeklyTarget: undefined }),
        })}
      />
      <div className="space-y-2">
        <label htmlFor={`${id}-text`} className="diri-title block text-ink">{avoid ? "I will avoid" : "I will"}</label>
        <Input
          id={`${id}-text`}
          value={value.text}
          maxLength={200}
          autoComplete="off"
          onChange={(e) => set({ text: e.target.value })}
          placeholder={placeholder ?? (avoid ? "scrolling in bed" : "read 10 pages")}
          className="h-12"
        />
        <p className="diri-caption text-ink-secondary">
          {avoid ? "Each day counts as clean once you finish it on Today." : "Pick something you do, not a result you hope for."}
        </p>
        {continued && (
          // In sight, not only behind the block: rewritten words would otherwise inherit a record unnoticed
          <div className="flex flex-wrap items-center gap-x-2">
            <p className="diri-caption min-w-0 wrap-anywhere text-ink">Carries on the record of “{continued.text}”.</p>
            <Button type="button" variant="ghost" onClick={() => set({ seriesId: null })} className="-ml-3">Start a new record</Button>
          </div>
        )}
      </div>

      <div className="diri-surface-2 divide-y divide-border rounded-2xl">
        {offered.length > 0 && (
          <Disclosure title="Continue an earlier one" detail={<Detail>{continued?.text ?? "No"}</Detail>}>
            <div className="space-y-2">
              <div role="group" aria-label="Continue an earlier one" className="max-h-72 space-y-1 overflow-y-auto">
                <EarlierChoice chosen={!continued} onClick={() => set({ seriesId: null })}>No, this one is new</EarlierChoice>
                {offered.map((e) => (
                  <EarlierChoice
                    key={e.seriesId}
                    chosen={e === continued}
                    detail={`${isAvoid(e) ? "Avoid. " : ""}${howOften(e)}`}
                    onClick={() => onChange({ ...e, goalId: value.goalId })}
                  >
                    {e.text}
                  </EarlierChoice>
                ))}
              </div>
              <p className="diri-caption text-ink-secondary">
                Its record and streak go on. Changing between do and avoid, or between chosen days and times a week, starts a new record.
              </p>
            </div>
          </Disclosure>
        )}

        <Disclosure title="Which days" detail={<Detail>{howOften(value)}</Detail>}>
          <div className="space-y-3">
            <Segmented<DayChoice>
              label="Which days"
              value={days}
              options={[
                { value: "every", label: "Every day" },
                { value: "chosen", label: "Chosen days" },
                ...(avoid ? [] : [{ value: "times" as const, label: "Per week" }]),
              ]}
              onChange={setDays}
            />
            {days === "chosen" && (
              <div role="group" aria-label="Weekdays" className="grid grid-cols-7 gap-1">
                {WEEK.map((day) => {
                  const chosen = value.scheduleDays?.includes(day) ?? false;
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={chosen}
                      aria-label={DAYS[day]}
                      onClick={() => toggleDay(day)}
                      className={cn(
                        "diri-body diri-focus h-11 rounded-lg border transition-colors duration-140",
                        chosen ? "border-transparent bg-primary text-primary-foreground" : "border-border-strong text-ink-secondary hover:bg-fill-hover hover:text-ink"
                      )}
                    >
                      {DAYS[day].slice(0, 2)}
                    </button>
                  );
                })}
              </div>
            )}
            {days === "times" && (
              <Segmented
                label="Times a week"
                value={value.weeklyTarget ?? 3}
                options={[1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: `${n}×` }))}
                onChange={(weeklyTarget) => set({ weeklyTarget })}
              />
            )}
          </div>
        </Disclosure>

        {!avoid && (
          <Disclosure title="How much" detail={<Detail>{value.target ? `${value.target} ${value.unit ?? ""}` : "Kept or not"}</Detail>}>
            <HowMuch target={value.target ?? null} unit={value.unit ?? ""} onChange={set} />
          </Disclosure>
        )}

        <Disclosure title="When and where" detail={<Detail>{value.cue?.trim() || "Not set"}</Detail>}>
          <div className="space-y-2">
            <Input
              aria-label="When and where"
              value={value.cue ?? ""}
              maxLength={MAX_CUE}
              autoComplete="off"
              onChange={(e) => set({ cue: e.target.value })}
              placeholder={avoid ? "In the evening, in my bedroom" : "After lunch, at my desk"}
            />
            <p className="diri-caption text-ink-secondary">Tie it to something that already happens each day. It stands on the card.</p>
          </div>
        </Disclosure>

        <Disclosure title="Group on Today" detail={<Detail>{value.groupName?.trim() || "None"}</Detail>}>
          <Group value={value.groupName ?? ""} onChange={(groupName) => set({ groupName })} />
        </Disclosure>

        {choices.length > 0 && (
          <Disclosure title="For which goal" detail={<Detail>{choices.find((c) => c.id === value.goalId)?.text ?? "None"}</Detail>}>
            <GoalSelect label="For which goal" value={value.goalId ?? null} choices={choices} onChange={(goalId) => set({ goalId })} />
          </Disclosure>
        )}

        <Disclosure
          title="Colour and icon"
          detail={
            <span data-hue={look.color} className="flex size-7 items-center justify-center rounded-lg bg-hue-fill text-white">
              <PromiseIcon name={look.icon} className="size-4" />
            </span>
          }
        >
          <div className="space-y-5"><LookPicker color={look.color} icon={look.icon} onChange={set} /></div>
        </Disclosure>

        <Disclosure title="On the card" detail={<Detail>{value.view ? PROMISE_VIEW_LABELS[value.view] : "As in settings"}</Detail>}>
          <div role="radiogroup" aria-label="On the card" className="space-y-0.5">
            {([null, ...PROMISE_VIEWS] as (PromiseView | null)[]).map((view) => {
              const chosen = (value.view ?? null) === view;
              return (
                <button
                  key={view ?? "default"}
                  type="button"
                  role="radio"
                  aria-checked={chosen}
                  onClick={() => set({ view })}
                  className="diri-body diri-focus flex min-h-11 w-full items-center justify-between rounded-lg px-2.5 text-left text-ink hover:bg-fill-hover"
                >
                  {view ? PROMISE_VIEW_LABELS[view] : "As in settings"}
                  {chosen && <Check className="size-4" strokeWidth={2} aria-hidden />}
                </button>
              );
            })}
          </div>
        </Disclosure>
      </div>
    </div>
  );
}

/** A part of the day or of life. Today shows the promises of one group together. */
function Group({ value, onChange }: { value: string; onChange: (group: string) => void }) {
  const [own, setOwn] = useState(value !== "" && !(PROMISE_GROUPS as readonly string[]).includes(value));
  return (
    <div className="space-y-3">
      <Segmented
        label="Group on Today"
        value={own ? "other" : value || "none"}
        options={[{ value: "none", label: "None" }, ...PROMISE_GROUPS.map((g) => ({ value: g, label: g })), { value: "other", label: "Other" }]}
        onChange={(next) => {
          setOwn(next === "other");
          onChange(next === "other" || next === "none" ? "" : next);
        }}
      />
      {own && <Input aria-label="Your own group" value={value} maxLength={MAX_GROUP} autoComplete="off" placeholder="Health" onChange={(e) => onChange(e.target.value)} />}
    </div>
  );
}

const UNITS = ["minutes", "pages", "glasses", "times"];

/** A number to reach on a day, or none: then the promise is simply kept or not. */
function HowMuch({ target, unit, onChange }: { target: number | null; unit: string; onChange: (change: Partial<PromiseDraft>) => void }) {
  const id = useId();
  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <label htmlFor={`${id}-target`} className="diri-body block text-ink">Each time</label>
        <Input
          id={`${id}-target`}
          value={target ?? ""}
          inputMode="numeric"
          autoComplete="off"
          placeholder="30"
          onChange={(e) => {
            const next = Math.min(MAX_AMOUNT, Number(e.target.value.replace(/\D/g, "")));
            onChange({ target: next || null, unit: next ? unit || UNITS[0] : "" });
          }}
          className="w-28 tabular-nums"
        />
      </div>
      {target && (
        <>
          <Segmented label="Unit" value={UNITS.includes(unit) ? unit : "other"} options={[...UNITS, "other"].map((u) => ({ value: u, label: u }))}
            onChange={(next) => onChange({ unit: next === "other" ? "" : next })} />
          {!UNITS.includes(unit) && (
            <Input aria-label="Your own unit" value={unit} maxLength={MAX_UNIT} autoComplete="off" placeholder="kilometres" onChange={(e) => onChange({ unit: e.target.value })} />
          )}
        </>
      )}
      <p className="diri-caption text-ink-secondary">Leave it empty when it is simply kept or not. With a number, Today counts up to it.</p>
    </div>
  );
}

function Detail({ children }: { children: React.ReactNode }) {
  return <span className="diri-body line-clamp-1 max-w-[46vw] text-right text-ink-secondary sm:max-w-64">{children}</span>;
}
