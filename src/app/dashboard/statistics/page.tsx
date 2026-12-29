import type { Metadata } from "next";
import Link from "next/link";
import { addDays, format } from "date-fns";
import { Flame, Medal } from "lucide-react";
import { Page, PageHeader } from "@/components/layout/page";
import { Feelings } from "@/components/statistics/feeling-panels";
import { KeptHero } from "@/components/days/kept-hero";
import { PromiseRecords } from "@/components/statistics/statistics-panels";
import { Button } from "@/components/ui/button";
import { getStatistics } from "@/queries/statistics";

export const metadata: Metadata = {
  title: "Statistics",
  description: "What you kept in the last 28 days",
};

const daysIn = (gaps: { from: string; days: number }[]) =>
  new Set(gaps.flatMap(({ from, days }) => Array.from({ length: days }, (_, i) => format(addDays(new Date(`${from}T00:00:00`), i), "yyyy-MM-dd"))));

export default async function StatisticsPage() {
  const { current, previous, streak, gaps, promises, feelings } = await getStatistics();

  return (
    <Page>
      <PageHeader title="Statistics" description="Last 28 days" />

      {promises.length > 0 ? (
        <>
          <KeptHero
            label="Kept in the last 28 days"
            total={current}
            before={previous.percent}
            facts={[
              { label: "Days in a row", icon: <Flame className="size-5" strokeWidth={1.75} aria-hidden />, value: streak.current },
              { label: "Best row of days", icon: <Medal className="size-5" strokeWidth={1.75} aria-hidden />, value: streak.best },
            ]}
          />
          <PromiseRecords promises={promises} empty={daysIn(gaps)} />
        </>
      ) : (
        <section className="diri-surface-2 rounded-2xl p-5">
          <h2 className="diri-title text-ink">Nothing ran in these days</h2>
          <p className="diri-body mt-0.5 mb-4 text-ink-secondary">Start an experiment and mark a few days.</p>
          <Button asChild size="lg" className="w-full sm:w-auto sm:self-start">
            <Link href="/dashboard/start">Start an experiment</Link>
          </Button>
        </section>
      )}

      {feelings && <Feelings stats={feelings} />}
    </Page>
  );
}
