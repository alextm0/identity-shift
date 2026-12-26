import type { Metadata } from 'next';
import Link from "next/link";
import { ChartNoAxesColumn, FlaskConical, Lightbulb } from "lucide-react";
import { format } from "date-fns";
import { getRequiredSession } from "@/lib/auth/server";
import { getSprintsData } from "@/queries/sprints";
import { getPlanningData } from "@/queries/planning";
import { getMyAllGoals, getMyGoalChoices } from "@/queries/year";
import { getDays } from "@/queries/days";
import { getDashboardData } from "@/queries/dashboard";
import { ExperimentHero } from "@/components/experiments/experiment-hero";
import { ExperimentPromises } from "@/components/experiments/experiment-promises";
import { PromiseIcon } from "@/components/today/promise-icon";
import { ArchivedPromise } from "@/components/sprints/archived-promise";
import { Disclosure } from "@/components/ui/disclosure";
import { Page, PageHeader } from "@/components/layout/page";
import { CloseSprintButton } from "@/components/sprints/close-sprint-button";
import { DeleteSprintButton } from "@/components/sprints/delete-sprint-button";
import { SprintForm } from "@/components/sprints/sprint-form";
import { Button } from "@/components/ui/button";
import { formatDay } from "@/lib/date-utils";
import { promiseLook } from "@/lib/promise-look";
import { canBringBack, notArchived } from "@/use-cases/archive";
import { howOften, isAvoid } from "@/use-cases/commitments";
import type { DayRecord } from "@/use-cases/days";
import { parseAnnualGoals } from "@/lib/type-helpers";
import type { SprintWithDetails } from "@/lib/types";
import { experimentRecord } from "@/use-cases/experiment-record";
import { earlierPromises } from "@/use-cases/series";
import { getUserNow } from "@/lib/user-time-zone";
import { SprintHistory } from "./sprint-history";

const TILE = "diri-focus diri-surface-2 diri-body flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl px-3 py-3 text-center text-ink transition-[background-color,scale] duration-140 ease-diri hover:bg-fill-hover active:scale-[0.98]";

export const metadata: Metadata = {
  title: 'Experiment',
  description: 'Your running experiment and the ones before it',
  robots: {
    index: false,
    follow: false,
  },
};

/** Percent of the decided days of everything that is owed day by day. A weekly promise owes no day in particular. */
function shareOf(sprint: SprintWithDetails, days: DayRecord[], today: string) {
  const record = experimentRecord(sprint, days, today);
  const daily = record.promises.filter((p) => !p.weekly);
  const due = daily.reduce((sum, p) => sum + p.due, 0);
  return { record, kept: due === 0 ? null : Math.round((daily.reduce((sum, p) => sum + p.kept, 0) / due) * 100) };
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

  const [record, { prioritiesWithProgress }] = await Promise.all([getDays(), getDashboardData()]);
  const shares = Object.fromEntries(allSprints.map((sprint) => [sprint.id, shareOf(sprint, record.days, record.today)]));

  return (
    <Page>
      <PageHeader title="Experiment" />

      {activeSprints.length > 0 ? (
        activeSprints.map((sprint) => {
          const { record: stands, kept } = shares[sprint.id] ?? shareOf(sprint as SprintWithDetails, record.days, record.today);
          const cards = prioritiesWithProgress.filter((card) => card.sprintId === sprint.id);
          const serves = [...new Set(sprint.goals.flatMap((goal) => goals.find((g) => g.id === goal.goalId)?.text ?? []))];
          const all = sprint.goals.flatMap((goal) => goal.promises);
          const away = all.filter((promise) => promise.archivedOn);
          const href = `/dashboard/sprint/${sprint.id}`;
          return (
            <section key={sprint.id} aria-label={sprint.name} className="space-y-3">
              <ExperimentHero
                name={sprint.name}
                href={href}
                serves={serves}
                day={stands.day}
                length={stands.length}
                from={formatDay(stands.first, 'MMM d')}
                to={formatDay(stands.last, 'MMM d')}
                kept={kept}
                over={stands.last < today}
                corner={<div className="-mt-2 -mr-2"><DeleteSprintButton sprintId={sprint.id} sprintName={sprint.name} /></div>}
              >
                <div className="grid grid-cols-3 gap-2 [&_button]:w-full">
                  <SprintForm sprintToEdit={sprint} annualGoals={annualGoals} earlier={earlier} />
                  <Button asChild variant="outline">
                    <Link href={href}>Details</Link>
                  </Button>
                  <CloseSprintButton sprintId={sprint.id} label="End" />
                </div>
              </ExperimentHero>

              {cards.length > 0 ? <ExperimentPromises cards={cards} day={today} /> : (
                <ul className="space-y-2">
                  {notArchived(all).map((promise, index) => {
                    const look = promiseLook(promise, index);
                    return (
                      <li key={promise.id} data-hue={look.color} className="diri-surface-2 flex items-center gap-3 rounded-2xl p-3">
                        <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-hue/18 text-hue">
                          <PromiseIcon name={look.icon} className="size-5.5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="diri-body block wrap-anywhere text-ink">{promise.text}</span>
                          <span className="diri-caption block text-ink-secondary">{isAvoid(promise) && 'Avoid. '}{howOften(promise)}</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}

              {away.length > 0 && (
                <div className="diri-surface-2 rounded-2xl">
                  <Disclosure title="Archived promises" detail={away.length}>
                    <ul className="space-y-3">
                      {away.map((promise) => (
                        <ArchivedPromise key={promise.id} id={promise.id} text={promise.text} archivedOn={promise.archivedOn!} canReturn={canBringBack(all, promise.archivedOn!, today)} />
                      ))}
                    </ul>
                  </Disclosure>
                </div>
              )}
            </section>
          );
        })
      ) : (
        <section className="diri-surface-2 rounded-2xl p-5 text-center">
          <span aria-hidden className="mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <FlaskConical className="size-7" strokeWidth={1.75} />
          </span>
          <h2 className="diri-title text-ink">Nothing is running</h2>
          <p className="diri-body mt-0.5 mb-4 text-pretty text-ink-secondary">
            Try one small thing for a few weeks.
          </p>
          <div className="flex flex-col justify-center gap-2 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/dashboard/start">Start an experiment</Link>
            </Button>
            {annualGoals.length > 0 && <SprintForm annualGoals={annualGoals} earlier={earlier} />}
          </div>
        </section>
      )}

      <SprintHistory sprints={allSprints} choices={choices} goals={goals} canStart={activeSprints.length === 0}
        kept={Object.fromEntries(allSprints.map((sprint) => [sprint.id, shares[sprint.id].kept]))} />

      {allSprints.length > 0 && (
        <nav aria-label="More about experiments" className="grid grid-cols-2 gap-3">
          <Link href="/dashboard/sprint/metrics" className={TILE}>
            <ChartNoAxesColumn className="size-5" strokeWidth={1.75} aria-hidden />
            Numbers
          </Link>
          {allSprints.some((s) => !s.active) && (
            <Link href="/dashboard/learned" className={TILE}>
              <Lightbulb className="size-5" strokeWidth={1.75} aria-hidden />
              What I know about me
            </Link>
          )}
        </nav>
      )}
    </Page>
  );
}
