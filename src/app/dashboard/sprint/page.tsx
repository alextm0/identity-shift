import type { Metadata } from 'next';
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { differenceInCalendarDays, format } from "date-fns";
import { getRequiredSession } from "@/lib/auth/server";
import { getSprintsData } from "@/queries/sprints";
import { getPlanningData } from "@/queries/planning";
import { getMyAllGoals, getMyGoalChoices } from "@/queries/year";
import { getDays } from "@/queries/days";
import { Page, PageHeader } from "@/components/layout/page";
import { CloseSprintButton } from "@/components/sprints/close-sprint-button";
import { DeleteSprintButton } from "@/components/sprints/delete-sprint-button";
import { PromiseList, dateRange } from "@/components/sprints/promise-list";
import { SprintForm } from "@/components/sprints/sprint-form";
import { Button } from "@/components/ui/button";
import { dayKey } from "@/lib/date-utils";
import { parseAnnualGoals } from "@/lib/type-helpers";
import type { SprintWithDetails } from "@/lib/types";
import { experimentRecord } from "@/use-cases/experiment-record";
import { earlierPromises } from "@/use-cases/series";
import { getUserNow } from "@/lib/user-time-zone";
import { SprintHistory } from "./sprint-history";

export const metadata: Metadata = {
  title: 'Experiment',
  description: 'Your running experiment and the ones before it',
  robots: {
    index: false,
    follow: false,
  },
};

/** `today` and the stored days are compared as YYYY-MM-DD. */
function whereItStands(sprint: SprintWithDetails, today: string) {
  const first = dayKey(sprint.startDate);
  const last = dayKey(sprint.endDate);
  if (first > today) return "Not started yet.";
  if (last < today) return "It is over and waits for your decision.";
  return `Day ${differenceInCalendarDays(today, first) + 1} of ${differenceInCalendarDays(last, first) + 1}.`;
}

export default async function SprintControlPage() {
  const { activeSprints, allSprints } = await getSprintsData();
  const [{ planning }, choices, goals] = await Promise.all([getPlanningData(), getMyGoalChoices(), getMyAllGoals()]);
  const { user } = await getRequiredSession();
  const today = format(await getUserNow(user.id), 'yyyy-MM-dd');
  // Combine all goal sources to ensure legacy data is available
  let annualGoals = parseAnnualGoals(planning);

  // Fallback to activeGoals/goals if annualGoals is empty (migration path)
  if (annualGoals.length === 0) {
    const legacyGoals = [
      ...(planning?.activeGoals || []),
      ...(planning?.goals || [])
    ];

    if (legacyGoals.length > 0) {
      annualGoals = legacyGoals.map(g => ({
        id: g.id,
        text: g.text,
        category: g.category,
        definitionOfDone: "Migrated goal",
        progressSignal: undefined,
        whyMatters: undefined,
        createdAt: g.createdAt || new Date(),
        updatedAt: g.updatedAt
      }));
    }
  }

  const earlier = earlierPromises(allSprints);

  // How each promise is going, so that this page answers it without a second one
  const record = await getDays();
  const running = allSprints.filter((sprint) => activeSprints.some((active) => active.id === sprint.id));
  const progress = Object.fromEntries(running.flatMap((sprint) => experimentRecord(sprint, record.days, record.today).promises).map((p) => [
    p.id,
    p.weekly ? `Kept ${p.kept} ${p.kept === 1 ? "time" : "times"} so far`
      : p.due === 0 ? ""
        : `${p.avoid ? "Clean" : "Kept"} on ${p.kept} of ${p.due} ${p.due === 1 ? "day" : "days"}`,
  ]));

  return (
    <Page>
      <PageHeader title="Experiment">
        {allSprints.some((s) => !s.active) && (
          <Button asChild variant="outline">
            <Link href="/dashboard/learned">What I know about me</Link>
          </Button>
        )}
        {allSprints.length > 0 && (
          <Button asChild variant="outline">
            <Link href="/dashboard/sprint/metrics">Numbers</Link>
          </Button>
        )}
      </PageHeader>

      {activeSprints.length > 0 ? (
        activeSprints.map((sprint) => (
          <section key={sprint.id} className="diri-surface-2 divide-y divide-border rounded-2xl">
            <div className="p-5">
              <h2 className="diri-title wrap-anywhere text-ink">
                <Link href={`/dashboard/sprint/${sprint.id}`} className="underline-offset-4 hover:underline">{sprint.name}</Link>
              </h2>
              <p className="diri-body mt-0.5 tabular-nums text-ink-secondary">
                {dateRange(sprint.startDate, sprint.endDate)}. {whereItStands(sprint, today)}
              </p>
            </div>
            <PromiseList sprint={sprint} today={today} goals={goals} progress={progress} />
            <Link href={`/dashboard/sprint/${sprint.id}`} className="diri-body flex min-h-11 items-center justify-between px-5 text-link">
              Calendar, question and changes <ChevronRight className="size-4" strokeWidth={1.75} aria-hidden />
            </Link>
            <div className="flex items-center gap-2 px-5 py-4">
              <SprintForm sprintToEdit={sprint} annualGoals={annualGoals} earlier={earlier} />
              <CloseSprintButton sprintId={sprint.id} />
              <div className="-mr-2 ml-auto">
                <DeleteSprintButton sprintId={sprint.id} sprintName={sprint.name} />
              </div>
            </div>
          </section>
        ))
      ) : (
        <section className="diri-surface-2 rounded-2xl p-5">
          <h2 className="diri-title text-ink">Nothing is running</h2>
          <p className="diri-body mt-0.5 mb-4 text-pretty text-ink-secondary">
            Pick one small thing to try, for a set number of weeks. One at a time, three promises at most.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/dashboard/start">Start an experiment</Link>
            </Button>
            {annualGoals.length > 0 && <SprintForm annualGoals={annualGoals} earlier={earlier} />}
          </div>
        </section>
      )}

      <SprintHistory sprints={allSprints} choices={choices} goals={goals} canStart={activeSprints.length === 0} />
    </Page>
  );
}
