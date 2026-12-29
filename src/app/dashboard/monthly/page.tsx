import type { Metadata } from "next";
import { Page, PageHeader } from "@/components/layout/page";
import { KeptHero } from "@/components/days/kept-hero";
import { MonthGrid } from "@/components/days/month-grid";
import { periodFacts } from "@/components/days/period-facts";
import { PeriodNav } from "@/components/days/period-nav";
import { formatDay } from "@/lib/date-utils";
import { getDays } from "@/queries/days";
import { buildMonth, monthAround } from "@/use-cases/period";

export const metadata: Metadata = { title: "Month" };

export default async function MonthPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const [{ month: asked }, { today, sprints, marks, days }] = await Promise.all([searchParams, getDays()]);
  const { current, before, after } = monthAround(asked, days.at(-1)?.key, today);
  const month = buildMonth({ records: days, sprints, marks, today }, current);

  return (
    <Page className="flex flex-col gap-6">
      <PageHeader title={formatDay(month.from, "MMMM yyyy")}>
        <PeriodNav unit="month" before={before} after={after} />
      </PageHeader>
      {month.total.target > 0 && <KeptHero label="Kept this month" total={month.total} facts={periodFacts(month)} />}
      <MonthGrid key={current} month={month} today={today} />
    </Page>
  );
}
