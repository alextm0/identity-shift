"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addDays, format } from "date-fns";
import { Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { startExperimentAction } from "@/actions/sprints";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MAX_PROMISES } from "@/lib/validators";

const WEEK_CHOICES = [2, 4, 6, 8];

export interface ExperimentDraft {
  promises: { text: string; timesPerWeek: number }[];
  why: string;
}

const often = (n: number) => (n === 7 ? "every day" : n === 1 ? "once a week" : `${n} times a week`);

const FIELD = "w-full rounded-xl border border-white/15 bg-white/5 px-4 text-base text-white placeholder:text-white/40 focus:border-action-emerald focus:outline-none";

export function ExperimentForm({ initial }: { initial?: ExperimentDraft }) {
  const router = useRouter();
  const [promises, setPromises] = useState(initial?.promises ?? [{ text: "", timesPerWeek: 7 }]);
  const [weeks, setWeeks] = useState(4);
  const [why, setWhy] = useState(initial?.why ?? "");
  const [isPending, setIsPending] = useState(false);

  const ready = promises.every((p) => p.text.trim().length >= 3);
  const lastDay = addDays(new Date(), weeks * 7 - 1);

  const update = (index: number, change: Partial<(typeof promises)[number]>) =>
    setPromises((all) => all.map((p, i) => (i === index ? { ...p, ...change } : p)));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || isPending) return;
    setIsPending(true);
    try {
      const result = await startExperimentAction({ promises, weeks, why: why.trim() || undefined });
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
              <label htmlFor={`promise-${i}`} className="font-semibold text-white">
                {i === 0 ? "I will" : "and I will"}
              </label>
              {promises.length > 1 && (
                <button
                  type="button"
                  aria-label={`Remove promise ${i + 1}`}
                  onClick={() => setPromises((all) => all.filter((_, j) => j !== i))}
                  className="flex h-11 w-11 items-center justify-center text-white/50 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <input
              id={`promise-${i}`}
              value={p.text}
              maxLength={200}
              autoComplete="off"
              onChange={(e) => update(i, { text: e.target.value })}
              placeholder={i === 0 ? "read 10 pages" : "walk for 20 minutes"}
              className={cn(FIELD, "h-14")}
            />
            <select
              aria-label={`How often, promise ${i + 1}`}
              value={p.timesPerWeek}
              onChange={(e) => update(i, { timesPerWeek: Number(e.target.value) })}
              className={cn(FIELD, "h-12 [&>option]:bg-[#14141F]")}
            >
              {[7, 6, 5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>{often(n)}</option>
              ))}
            </select>
          </div>
        ))}
        <p className="text-sm text-white/60">Pick something you do, not a result you hope for.</p>
        {promises.length < MAX_PROMISES && (
          <button
            type="button"
            onClick={() => setPromises((all) => [...all, { text: "", timesPerWeek: 7 }])}
            className="inline-flex min-h-11 items-center text-sm font-semibold text-white/70 hover:text-white"
          >
            <Plus className="mr-2 h-4 w-4" /> Add another promise
          </button>
        )}
      </div>

      <fieldset>
        <legend className="mb-2 font-semibold text-white">for</legend>
        <div className="grid grid-cols-4 gap-2">
          {WEEK_CHOICES.map((w) => (
            <button
              key={w}
              type="button"
              aria-pressed={weeks === w}
              onClick={() => setWeeks(w)}
              className={cn(
                "h-12 rounded-xl border text-sm font-semibold transition-colors",
                weeks === w
                  ? "border-action-emerald bg-action-emerald text-[#09090b]"
                  : "border-white/15 bg-white/5 text-white/80 hover:border-white/30"
              )}
            >
              {w} weeks
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-white/60" suppressHydrationWarning>
          Last day: {format(lastDay, "EEEE, MMMM d")}. Then you decide: persist, pause or pivot.
        </p>
      </fieldset>

      <div className="space-y-2">
        <label htmlFor="why" className="font-semibold text-white">
          What do you want to find out? <span className="font-normal text-white/50">Optional</span>
        </label>
        <input
          id="why"
          value={why}
          maxLength={200}
          autoComplete="off"
          onChange={(e) => setWhy(e.target.value)}
          placeholder="Do I sleep better when I read at night?"
          className={cn(FIELD, "h-14")}
        />
      </div>

      <Button
        type="submit"
        disabled={!ready || isPending}
        className="h-14 w-full rounded-xl bg-action-emerald text-base normal-case text-[#09090b] hover:bg-action-emerald/90"
      >
        {isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : "Start the experiment"}
      </Button>
    </form>
  );
}
