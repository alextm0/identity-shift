import type { Metadata } from "next";
import Link from "next/link";
import { Page, PageHeader } from "@/components/layout/page";
import { KeptHero } from "@/components/days/kept-hero";
import { periodFacts } from "@/components/days/period-facts";
import { PeriodNav } from "@/components/days/period-nav";
import { WeekGrid } from "@/components/days/week-grid";
import { Button } from "@/components/ui/button";
import { formatDay } from "@/lib/date-utils";
import { getDays } from "@/queries/days";
import { buildWeek, weekAround } from "@/use-cases/period";

export const metadata: Metadata = { title: "Week" };

export default async function WeekPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const [{ week: asked }, { today, sprints, marks, days }] = await Promise.all([searchParams, getDays()]);
  const { current, before, after } = weekAround(asked, days.at(-1)?.key, today);
  const week = buildWeek({ records: days, sprints, marks, today }, current);
  const range = `${formatDay(week.from, "MMM d")} to ${formatDay(week.to, week.from.slice(0, 7) === week.to.slice(0, 7) ? "d" : "MMM d")}`;

  return (
    <Page className="flex flex-col gap-6 md:max-w-4xl">
      <PageHeader title={after ? range : "This week"} description={after ? undefined : range}>
        <PeriodNav unit="week" before={before} after={after} />
      </PageHeader>
      {week.total.target > 0 && <KeptHero label="Kept this week" total={week.total} facts={periodFacts(week)} />}
      <WeekGrid key={current} week={week} today={today} />
      {week.promises.length === 0 && !after && (
        <Button asChild size="lg" className="w-full sm:w-auto sm:self-start">
          <Link href="/dashboard/start">Start an experiment</Link>
        </Button>
      )}
    </Page>
  );
}
