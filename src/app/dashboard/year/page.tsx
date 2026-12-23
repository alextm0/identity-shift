import type { Metadata } from "next";
import Link from "next/link";
import { Page, PageHeader } from "@/components/layout/page";
import { Figures } from "@/components/reviews/figures";
import { Button } from "@/components/ui/button";
import { LinkList } from "@/components/ui/link-list";
import { QuietAreas } from "@/components/year/area-list";
import { YearDays } from "@/components/year/year-days";
import { YearGoals } from "@/components/year/year-goals";
import { YearTurn } from "@/components/year/year-turn";
import { YearWheel } from "@/components/year/year-wheel";
import { getYearData } from "@/queries/year";
import { lifeAreas } from "@/use-cases/areas";
import { yearGoals } from "@/use-cases/year";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Year" };

export default async function YearPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const requested = Number((await searchParams).year);
  const { year, years, now, plan, record, review, turn, unattached, choices } = await getYearData(requested || undefined);
  const goals = yearGoals(plan);
  const calendarYear = now.getFullYear();
  const closing = year < calendarYear || (year === calendarYear && now.getMonth() === 11);
  const begun = year <= calendarYear;
  const reviewed = review?.status === "completed";
  const { total } = record;
  const areas = lifeAreas(goals, record.byGoal, reviewed ? review.ratings : plan?.wheelOfLife, plan?.targetWheelOfLife);
  const isOver = year < calendarYear;

  const links = [
    ...(plan?.status === "completed" || goals.length > 0
      ? [{ href: `/dashboard/planning/view?year=${year}`, label: `The whole ${year} plan` }]
      : []),
    ...(reviewed ? [{ href: `/review/${year}`, label: `${year} review` }] : []),
    { href: "/dashboard/monthly", label: "Monthly review" },
    { href: "/dashboard/sprint", label: "Experiments" },
  ];

  return (
    <Page width="default">
      <PageHeader title={year}>
        <nav aria-label="Year">
          <ul className="diri-surface-2 flex gap-0.5 rounded-xl p-0.5">
            {years.slice(-4).map((y) => (
              <li key={y}>
                <Link
                  href={`/dashboard/year?year=${y}`}
                  aria-current={y === year ? "page" : undefined}
                  className={cn(
                    "diri-body diri-focus flex h-[calc(var(--control-h)-6px)] items-center rounded-lg px-3 tabular-nums transition-colors duration-140 pointer-coarse:h-11",
                    y === year ? "bg-fill-active text-ink" : "text-ink-secondary hover:text-ink"
                  )}
                >
                  {y}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </PageHeader>

      {plan?.futureIdentity && (
        <section aria-labelledby="identity-title" className="max-w-2xl">
          <h2 id="identity-title" className="diri-body text-ink-secondary">In December {year}, I’m the kind of person who…</h2>
          <p className="diri-title mt-1 wrap-anywhere text-pretty text-ink">{plan.futureIdentity}</p>
        </section>
      )}

      {turn && <YearTurn turn={turn} />}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="goals-title" className="space-y-3">
          <h2 id="goals-title" className="diri-title text-ink">Areas of life</h2>
          {plan && goals.length > 0 ? (
            <>
              <YearGoals
                planId={plan.id}
                areas={areas.filter((a) => a.goals.length > 0)}
                records={record.byGoal}
                closing={closing}
                open={!isOver}
              />
              <QuietAreas areas={areas.filter((a) => a.goals.length === 0)} title={isOver ? `No goal in ${year}` : "Nothing going on"} />
            </>
          ) : (
            <div className="diri-surface-2 rounded-2xl p-5">
              <p className="diri-body text-ink-secondary">
                {year < calendarYear || (closing && !plan)
                  ? `No plan was written in the app for ${year}.`
                  : `Nothing is planned for ${year} yet.`}
              </p>
              {year === turn?.planningYear || (year === calendarYear && !closing) ? (
                <Button asChild size="lg" className="mt-4 w-full sm:w-auto">
                  <Link href="/dashboard/planning">{plan ? "Continue the plan" : "Write the plan"}</Link>
                </Button>
              ) : null}
            </div>
          )}
          {begun && unattached.length > 0 && choices.length > 0 && (
            <p className="diri-body text-ink-secondary">
              “{unattached[0].name}” doesn’t serve a goal yet.{" "}
              <Link href="/dashboard/sprint" className="text-link underline-offset-4 hover:underline">Attach it</Link>
            </p>
          )}
        </section>
        <YearWheel
          start={plan?.wheelOfLife}
          end={reviewed ? review.ratings : null}
          target={plan?.targetWheelOfLife}
        />
      </div>

      {begun && (
        <>
          {total.target > 0 && (
            <Figures
              label={`${year} in numbers`}
              figures={[
                { label: "Promises kept", value: total.kept, unit: `of ${total.target}` },
                { label: "Days logged", value: record.daysLogged, unit: `of ${record.daysLogged + record.daysMissed}` },
                { label: "Experiments", value: total.experiments.length, unit: "" },
              ]}
            />
          )}
          {record.daysLogged + record.daysMissed > 0 && (
            <YearDays days={record.days} daysLogged={record.daysLogged} daysMissed={record.daysMissed} />
          )}
        </>
      )}

      <LinkList links={links} />
    </Page>
  );
}
