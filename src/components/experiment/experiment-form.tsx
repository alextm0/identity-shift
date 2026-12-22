"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addDays, format } from "date-fns";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { usePersonNow } from "@/components/layout/person-now";
import { startExperimentAction } from "@/actions/sprints";
import { DotLoader } from "@/components/motion/dot-loader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { GoalSelect } from "@/components/year/goal-select";
import type { GoalChoice } from "@/use-cases/year";
import { MAX_PROMISES } from "@/lib/validators";

const WEEK_CHOICES = [2, 4, 6, 8];

export interface ExperimentDraft {
  promises: { text: string; timesPerWeek: number }[];
  why: string;
  /** The yearly goal the last one served. */
  goalId?: string;
}

const often = (n: number) => (n === 7 ? "every day" : n === 1 ? "once a week" : `${n} times a week`);

export function ExperimentForm({ initial, choices = [] }: { initial?: ExperimentDraft; choices?: GoalChoice[] }) {
  const router = useRouter();
  const now = usePersonNow();
  const [promises, setPromises] = useState(initial?.promises ?? [{ text: "", timesPerWeek: 7 }]);
  const [weeks, setWeeks] = useState(4);
  const [why, setWhy] = useState(initial?.why ?? "");
  const [goalId, setGoalId] = useState(choices.some((c) => c.id === initial?.goalId) ? initial?.goalId : undefined);
  const [isPending, setIsPending] = useState(false);

  const words = choices.find((c) => c.id === goalId)?.why;
  const ready = promises.every((p) => p.text.trim().length >= 3);
  const lastDay = addDays(now, weeks * 7 - 1);

  const update = (index: number, change: Partial<(typeof promises)[number]>) =>
    setPromises((all) => all.map((p, i) => (i === index ? { ...p, ...change } : p)));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || isPending) return;
    setIsPending(true);
    try {
      const result = await startExperimentAction({ promises, weeks, why: why.trim() || undefined, goalId });
      if (result.success) {
        toast.success("Started. Now log your first day.");
        router.push("/dashboard/daily");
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
    <form onSubmit={handleSubmit} className="space-y-8">
      <div className="space-y-4">
        {promises.map((p, i) => (
          <div key={i} className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor={`promise-${i}`} className="diri-title text-ink">
                {i === 0 ? "I will" : "and I will"}
              </label>
              {promises.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove promise ${i + 1}`}
                  onClick={() => setPromises((all) => all.filter((_, j) => j !== i))}
                >
                  <X className="size-4" />
                </Button>
              )}
            </div>
            <Input
              id={`promise-${i}`}
              value={p.text}
              maxLength={200}
              autoComplete="off"
              onChange={(e) => update(i, { text: e.target.value })}
              placeholder={i === 0 ? "read 10 pages" : "walk for 20 minutes"}
              className="h-12"
            />
            <select
              aria-label={`How often, promise ${i + 1}`}
              value={p.timesPerWeek}
              onChange={(e) => update(i, { timesPerWeek: Number(e.target.value) })}
              className="diri-field h-11 w-full rounded-lg px-3"
            >
              {[7, 6, 5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n} className="bg-surface-3 text-ink">{often(n)}</option>
              ))}
            </select>
          </div>
        ))}
        <p className="diri-caption text-ink-secondary">Pick something you do, not a result you hope for.</p>
        {promises.length < MAX_PROMISES && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => setPromises((all) => [...all, { text: "", timesPerWeek: 7 }])}
            className="-ml-3"
          >
            <Plus className="size-4" /> Add another promise
          </Button>
        )}
      </div>

      <div className="space-y-2">
        <p id="weeks-label" className="diri-title text-ink">for</p>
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

      {choices.length > 0 && (
        <div className="space-y-2">
          <label htmlFor="goal" className="block diri-title text-ink">
            Which goal is it for? <span className="diri-body font-normal text-ink-muted">Optional</span>
          </label>
          <GoalSelect id="goal" value={goalId ?? null} choices={choices} onChange={(id) => setGoalId(id ?? undefined)} />
          {words && <p className="diri-caption wrap-anywhere text-ink-secondary">You said: “{words}”</p>}
        </div>
      )}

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
      </div>

      <Button type="submit" size="lg" disabled={!ready || isPending} className="w-full">
        {isPending && <DotLoader label="Starting" />}
        Start the experiment
      </Button>
    </form>
  );
}
