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
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import type { GoalChoice } from "@/use-cases/year";
import { betScale } from "@/use-cases/bet";
import { stillFree } from "@/use-cases/series";
import { MAX_PROMISES } from "@/lib/validators";
import { newPromise, PromiseBlocks, promiseProblem, PromisePreview, type EarlierPromise, type PromiseDraft } from "./promise-blocks";

const WEEK_CHOICES = [2, 4, 6, 8];

export interface ExperimentDraft {
  promises: PromiseDraft[];
  why: string;
}

/** Up to three promises, for a few weeks. One is open at a time, the others stand as their cards. */
export function ExperimentForm({ initial, goalId, choices = [], earlier = [] }: {
  initial?: ExperimentDraft; goalId?: string; choices?: GoalChoice[]; earlier?: EarlierPromise[];
}) {
  const router = useRouter();
  const now = usePersonNow();
  const goalOf = (id?: string | null) => choices.find((c) => c.id === id);
  const [promises, setPromises] = useState<PromiseDraft[]>(
    () => initial?.promises.map((p) => ({ ...p, goalId: goalOf(p.goalId)?.id ?? null })) ?? [{ ...newPromise(), goalId: goalOf(goalId)?.id ?? null }]
  );
  const [open, setOpen] = useState(0);
  const [weeks, setWeeks] = useState(4);
  const [why, setWhy] = useState(initial?.why ?? "");
  const [bet, setBet] = useState("");
  const [isPending, setIsPending] = useState(false);

  const lastDay = addDays(now, weeks * 7 - 1);
  const outOf = betScale(promises, weeks, now);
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
        promises, weeks, why: why.trim() || undefined, bet: bet === "" ? undefined : Math.min(Number(bet), outOf),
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
    <form onSubmit={handleSubmit} className="flex flex-col gap-8">
      <ol className="flex flex-col gap-6">
        {promises.map((promise, i) => (
          <li key={i} className="flex flex-col gap-3">
            <PromisePreview promise={promise} index={i} goal={goalOf(promise.goalId)?.text} />
            {open === i ? (
              <PromiseBlocks
                value={promise}
                index={i}
                choices={choices}
                earlier={stillFree(earlier, promises.filter((_, j) => j !== i))}
                placeholder={i > 0 && promise.kind !== "avoid" ? "walk for 20 minutes" : undefined}
                onChange={(next) => setPromises((all) => all.map((p, j) => (j === i ? next : p)))}
              />
            ) : (
              <Button className="self-start" type="button" variant="outline" aria-label={`Change promise ${i + 1}`} onClick={() => setOpen(i)}>Change</Button>
            )}
            {promises.length > 1 && open === i && (
              <Button className="self-start" type="button" variant="outline" aria-label={`Remove promise ${i + 1}`} onClick={() => remove(i)}>
                Remove this promise
              </Button>
            )}
          </li>
        ))}
      </ol>

      {promises.length < MAX_PROMISES && (
        <Button type="button" variant="outline" size="lg" onClick={add} className="w-full">
          <Plus className="size-4" aria-hidden /> Add another promise
        </Button>
      )}

      <div className="flex flex-col gap-2">
        <p id="weeks-label" className="diri-title text-ink">For how long</p>
        <Segmented
          labelledBy="weeks-label"
          value={weeks}
          onChange={setWeeks}
          options={WEEK_CHOICES.map((w) => ({ value: w, label: `${w} weeks` }))}
        />
        <p className="diri-caption text-ink-secondary" suppressHydrationWarning>
          Last day: {format(lastDay, "EEEE, MMMM d")}. Then you decide: persist, pause or pivot.
        </p>
      </div>

      <div className="flex flex-col gap-2">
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

      <div className="flex flex-col gap-2">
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
          onChange={(e) => setBet(e.target.value.replace(/\D/g, "").slice(0, 2))}
          onBlur={() => bet !== "" && Number(bet) > outOf && setBet(String(outOf))}
          className="h-12 w-28 tabular-nums"
        />
      </div>

      <Button type="submit" size="lg" disabled={isPending} aria-busy={isPending} className="w-full">
        {isPending && <DotLoader label="Starting" />}
        Start the experiment
      </Button>
    </form>
  );
}
