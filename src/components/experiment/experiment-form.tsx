"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addDays, format } from "date-fns";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { usePersonNow } from "@/components/layout/person-now";
import { startExperimentAction } from "@/actions/sprints";
import { DotLoader } from "@/components/motion/dot-loader";
import { Button } from "@/components/ui/button";
import { DisclosureChevron } from "@/components/ui/disclosure";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import type { GoalChoice } from "@/use-cases/year";
import { betScale } from "@/use-cases/bet";
import { stillFree } from "@/use-cases/series";
import { MAX_PROMISES } from "@/lib/validators";
import { newPromise, PromiseBlocks, promiseProblem, PromisePreview, type EarlierPromise, type PromiseDraft } from "./promise-blocks";

const SHORT_DURATIONS = [
  { key: "2w", label: "2 weeks", weeks: 2, days: undefined },
  { key: "4w", label: "4 weeks", weeks: 4, days: undefined },
  { key: "6w", label: "6 weeks", weeks: 6, days: undefined },
  { key: "8w", label: "8 weeks", weeks: 8, days: undefined },
] as const;

const QUEST_DURATIONS = [
  { key: "12w", label: "12 weeks (Quarter)", weeks: 12, days: undefined },
  { key: "100d", label: "100 days", weeks: 15, days: 100 },
] as const;

type DurationKey = (typeof SHORT_DURATIONS)[number]["key"] | (typeof QUEST_DURATIONS)[number]["key"];
const ALL_DURATIONS = [...SHORT_DURATIONS, ...QUEST_DURATIONS];

export interface ExperimentDraft {
  promises: PromiseDraft[];
  why: string;
}

/** Up to three promises, for a few weeks. One is open at a time, the others stand as their cards. */
export function ExperimentForm({ initial, goalId, choices = [], earlier = [], first = false, defaultQuestLengths = false }: {
  initial?: ExperimentDraft; goalId?: string; choices?: GoalChoice[]; earlier?: EarlierPromise[];
  /** A person's first one: only the words and the length, until they ask for the rest. */
  first?: boolean;
  defaultQuestLengths?: boolean;
}) {
  const router = useRouter();
  const now = usePersonNow();
  const goalOf = (id?: string | null) => choices.find((c) => c.id === id);
  const [promises, setPromises] = useState<PromiseDraft[]>(
    () => initial?.promises.map((p) => ({ ...p, goalId: goalOf(p.goalId)?.id ?? null })) ?? [{ ...newPromise(), goalId: goalOf(goalId)?.id ?? null }]
  );
  const [open, setOpen] = useState(0);
  const [durationKey, setDurationKey] = useState<DurationKey>("4w");
  const [showQuestLengths, setShowQuestLengths] = useState(defaultQuestLengths);
  const [why, setWhy] = useState(initial?.why ?? "");
  const [bet, setBet] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [short, setShort] = useState(first);

  const selected = ALL_DURATIONS.find((d) => d.key === durationKey) ?? SHORT_DURATIONS[1];
  const totalDays = selected.days ?? selected.weeks * 7;
  const lastDay = addDays(now, totalDays - 1);
  const outOf = betScale(promises, selected.weeks, now, selected.days);
  const words = goalOf(promises[open]?.goalId)?.why;

  const add = () => {
    setPromises((all) => [...all, newPromise()]);
    setOpen(promises.length);
  };
  const remove = (index: number) => {
    setPromises((all) => all.filter((_, i) => i !== index));
    setOpen(Math.max(0, index - 1));
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isPending) return;
    const wrong = promises.findIndex(promiseProblem);
    if (wrong >= 0) {
      setOpen(wrong);
      toast.error(promiseProblem(promises[wrong]));
      return;
    }
    setIsPending(true);
    try {
      const result = await startExperimentAction({
        promises,
        weeks: selected.weeks,
        ...(selected.days ? { days: selected.days } : {}),
        why: why.trim() || undefined,
        bet: bet === "" ? undefined : Math.min(Number(bet), outOf),
      });
      if (result.success) {
        toast.success("Experiment started");
        router.push("/dashboard");
        router.refresh();
        return;
      }
      toast.error(result.error);
    } catch {
      toast.error("Could not start. Check your connection and try again.");
    }
    setIsPending(false);
  }

  return (
    <form onSubmit={handleSubmit} className={short ? "space-y-4" : "space-y-8"}>
      <ol className="space-y-6">
        {promises.map((promise, i) => (
          <li key={i} className="space-y-3">
            <PromisePreview promise={promise} index={i} goal={goalOf(promise.goalId)?.text} compact={short} />
            {open === i ? (
              <PromiseBlocks
                value={promise}
                index={i}
                short={short}
                choices={choices}
                earlier={stillFree(earlier, promises.filter((_, j) => j !== i))}
                placeholder={i > 0 && promise.kind !== "avoid" ? "walk for 20 minutes" : undefined}
                onChange={(next) => setPromises((all) => all.map((p, j) => (j === i ? next : p)))}
              />
            ) : (
              <Button type="button" variant="outline" aria-label={`Change promise ${i + 1}`} onClick={() => setOpen(i)}>Change</Button>
            )}
            {promises.length > 1 && open === i && (
              <Button type="button" variant="outline" aria-label={`Remove promise ${i + 1}`} onClick={() => remove(i)}>
                Remove this promise
              </Button>
            )}
          </li>
        ))}
      </ol>

      {!short && promises.length < MAX_PROMISES && (
        <Button type="button" variant="outline" size="lg" onClick={add} className="w-full">
          <Plus className="size-4" aria-hidden /> Add another promise
        </Button>
      )}

      <div className="space-y-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <p id="weeks-label" className="diri-title text-ink">For how long</p>
          <button
            type="button"
            onClick={() => setShowQuestLengths((v) => !v)}
            className="diri-caption diri-focus rounded-md px-1.5 py-0.5 text-link hover:underline"
          >
            {showQuestLengths ? "Standard (2–8w)" : "Quarter / 100 days"}
          </button>
        </div>
        <Segmented
          labelledBy="weeks-label"
          value={durationKey}
          onChange={setDurationKey}
          options={(showQuestLengths ? [...SHORT_DURATIONS.slice(1, 2), ...QUEST_DURATIONS] : SHORT_DURATIONS).map((d) => ({
            value: d.key,
            label: d.label,
          }))}
        />
        {!short && <p className="diri-caption text-ink-secondary" suppressHydrationWarning>
          Last day: {format(lastDay, "EEEE, MMMM d")}. Then you decide: persist, pause or pivot.
        </p>}
      </div>

      {short && (
        <button
          type="button"
          aria-expanded={false}
          onClick={() => setShort(false)}
          className="diri-surface-2 diri-body diri-focus flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl px-4 py-2 text-left text-ink active:bg-fill-pressed"
        >
          More choices
          <span className="flex items-center gap-2 text-ink-secondary">
            Days, amount, look
            <DisclosureChevron open={false} />
          </span>
        </button>
      )}

      {!short && <>
      <div className="space-y-2">
        <label htmlFor="why" className="block diri-title text-ink">
          What do you want to find out? <span className="diri-body font-normal text-ink-muted">Optional</span>
        </label>
        <Input
          id="why"
          value={why}
          maxLength={200}
          autoComplete="off"
          onChange={(e) => setWhy(e.target.value)}
          placeholder="Do I sleep better when I read at night?"
          className="h-12"
        />
        {words && <p className="diri-caption wrap-anywhere text-ink-secondary">You said about this goal: “{words}”</p>}
      </div>

      <div className="space-y-2">
        <label htmlFor="bet" className="block diri-title text-ink">
          Your bet <span className="diri-body font-normal text-ink-muted">Optional</span>
        </label>
        <p id="bet-hint" className="diri-body text-ink-secondary" suppressHydrationWarning>
          On how many of the {outOf} days will you keep it?{promises.length > 1 && " A day counts when you keep everything due that day."} At the end you see it next to the record.
        </p>
        <Input
          id="bet"
          aria-describedby="bet-hint"
          value={bet}
          inputMode="numeric"
          autoComplete="off"
          onChange={(e) => setBet(e.target.value.replace(/\D/g, "").slice(0, 3))}
          onBlur={() => bet !== "" && Number(bet) > outOf && setBet(String(outOf))}
          className="h-12 w-28 tabular-nums"
        />
      </div>
      </>}

      <Button type="submit" size="lg" disabled={isPending} aria-busy={isPending} className="w-full">
        {isPending && <DotLoader label="Starting" />}
        Start the experiment
      </Button>
    </form>
  );
}
