import type { Metadata } from "next";
import Link from "next/link";
import { getRequiredSession } from "@/lib/auth/server";
import { getActiveSprints, getSprints } from "@/data-access/sprints";
import { Button } from "@/components/ui/button";
import { ExperimentForm, type ExperimentDraft } from "@/components/experiment/experiment-form";
import { MANIFESTO_TITLE, RHYTHM } from "@/lib/content/manifesto";
import { MAX_PROMISES } from "@/lib/validators";
import type { SprintWithDetails } from "@/lib/types";

export const metadata: Metadata = { title: "Start an experiment" };

function toDraft(sprint: SprintWithDetails): ExperimentDraft {
  const goal = sprint.goals[0];
  return {
    promises: sprint.goals.flatMap((g) => g.promises).slice(0, MAX_PROMISES).map((p) => ({
      text: p.text,
      timesPerWeek: p.type === "weekly" ? Math.min(7, p.weeklyTarget ?? 3) : p.scheduleDays?.length || 7,
    })),
    why: goal && goal.goalText !== sprint.name ? goal.goalText : "",
  };
}

export default async function StartPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { user } = await getRequiredSession();
  const { from } = await searchParams;
  const [[open], all] = await Promise.all([getActiveSprints(user.id), getSprints(user.id)]);

  if (open) {
    return (
      <div className="mx-auto max-w-xl py-8 md:py-16">
        <h1 className="text-3xl font-bold tracking-tight">One experiment at a time</h1>
        <p className="mt-4 leading-relaxed text-white/70">
          “{open.name}” is still open. End it first and decide: persist, pause or pivot.
        </p>
        <Button asChild className="mt-8 h-12 bg-action-emerald normal-case text-[#09090b] hover:bg-action-emerald/90">
          <Link href="/dashboard/sprint">Go to the experiment</Link>
        </Button>
      </div>
    );
  }

  const previous = from ? all.find((s) => s.id === from) : undefined;
  const draft = previous ? toDraft(previous) : undefined;
  const isFirst = all.length === 0;

  return (
    <div className="mx-auto max-w-xl py-4 md:py-12">
      <h1 className="text-4xl font-bold leading-tight tracking-tight">
        {isFirst ? MANIFESTO_TITLE : "What will you try next?"}
      </h1>
      {isFirst && (
        <div className="mt-5 space-y-2 leading-relaxed text-white/70">
          <p>Start with one tiny experiment. {RHYTHM[0].when.replace("Today, ", "It takes ")} a day: {RHYTHM[0].what.charAt(0).toLowerCase() + RHYTHM[0].what.slice(1)}</p>
          <Link href="/docs" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4 hover:text-white">
            The ideas behind it
          </Link>
        </div>
      )}
      <div className="mt-8">
        <ExperimentForm initial={draft?.promises.length ? draft : undefined} />
      </div>
    </div>
  );
}
