import type { Metadata } from "next";
import Link from "next/link";
import { getRequiredSession } from "@/lib/auth/server";
import { getActiveSprints, getSprints } from "@/data-access/sprints";
import { getSettings } from "@/data-access/settings";
import { Page, PageHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { ExperimentForm, type ExperimentDraft } from "@/components/experiment/experiment-form";
import { MANIFESTO_TITLE, RHYTHM } from "@/lib/content/manifesto";
import { MAX_PROMISES } from "@/lib/validators";
import { getMyGoalChoices } from "@/queries/year";
import type { SprintWithDetails } from "@/lib/types";
import { notArchived } from "@/use-cases/archive";
import { questionOf } from "@/use-cases/experiment-record";
import { toPromiseDraft } from "@/use-cases/promise-draft";
import { earlierPromises, seriesOf } from "@/use-cases/series";

export const metadata: Metadata = { title: "Start an experiment" };

function toDraft(sprint: SprintWithDetails, yearGoals: string[]): ExperimentDraft {
  return {
    promises: sprint.goals.flatMap((g) => notArchived(g.promises).map((p) => ({ ...toPromiseDraft(p), id: undefined, seriesId: seriesOf(p), goalId: g.goalId }))).slice(0, MAX_PROMISES),
    why: questionOf(sprint, yearGoals),
  };
}

export default async function StartPage({ searchParams }: { searchParams: Promise<{ from?: string; goal?: string }> }) {
  const { user } = await getRequiredSession();
  const { from, goal } = await searchParams;
  const [[open], all, choices, settings] = await Promise.all([
    getActiveSprints(user.id),
    getSprints(user.id),
    getMyGoalChoices(),
    getSettings(user.id),
  ]);

  if (open) {
    return (
      <Page className="max-w-xl md:pt-8">
        <PageHeader
          title="One experiment at a time"
          description={`“${open.name}” is still open. End it first and decide: persist, pause or pivot.`}
        />
        <Button asChild size="lg">
          <Link href="/dashboard/sprint">Go to the experiment</Link>
        </Button>
      </Page>
    );
  }

  const previous = from ? all.find((s) => s.id === from) : undefined;
  // The next one can start from a goal of the year
  const forGoal = choices.some((c) => c.id === goal) ? goal : undefined;
  const draft = previous ? toDraft(previous, choices.map((choice) => choice.text)) : undefined;
  const isFirst = all.length === 0;

  return (
    <Page className="max-w-xl md:pt-8">
      <div>
        <PageHeader
          title={isFirst ? MANIFESTO_TITLE : "What will you try next?"}
          description={
            isFirst &&
            `Start with one tiny experiment. ${RHYTHM[0].when.replace("Today, ", "It takes ")} a day: ${RHYTHM[0].what.charAt(0).toLowerCase()}${RHYTHM[0].what.slice(1)}`
          }
        />
        {isFirst && (
          <Link href="/docs" className="diri-body inline-flex min-h-11 items-center text-link underline-offset-4 hover:underline">
            The ideas behind it
          </Link>
        )}
      </div>
      <ExperimentForm
        initial={draft?.promises.length ? draft : undefined}
        goalId={forGoal}
        choices={choices}
        earlier={earlierPromises(all)}
        defaultQuestLengths={settings.questLengths}
      />
    </Page>
  );
}
