import type { Metadata } from "next";
import Link from "next/link";
import { format } from "date-fns";
import { Page, PageHeader } from "@/components/layout/page";
import { MonthSelect } from "@/components/reviews/month-select";
import { MonthlyReviewPanelNew } from "@/components/reviews/monthly-review-panel-new";
import { Button } from "@/components/ui/button";
import { getMonthlyData } from "@/queries/monthly";

export const metadata: Metadata = { title: "Monthly review" };

export default async function MonthlyReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const params = await searchParams;
  const { hasSprints, sprints, months, rated, monthlyLogs, promiseLogs, latestReview, monthStr } = await getMonthlyData(params.month);

  if (!hasSprints) {
    return (
      <Page>
        <PageHeader title="Monthly review" />
        <section className="diri-surface-2 rounded-2xl p-5">
          <h2 className="diri-title text-ink">Nothing to look back on yet</h2>
          <p className="diri-body mt-0.5 mb-4 text-ink-secondary">
            The monthly review compares how the month felt with what your record shows. Start an experiment first.
          </p>
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link href="/dashboard/start">Start an experiment</Link>
          </Button>
        </section>
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader title="Monthly review" description="How it felt, against what the record shows.">
        <MonthSelect month={monthStr} months={months} rated={rated} />
      </PageHeader>
      {sprints.length === 0 ? (
        <section className="diri-surface-2 rounded-2xl p-5">
          <h2 className="diri-title text-ink">No experiment ran in {format(new Date(`${monthStr}-01T00:00:00`), "MMMM yyyy")}</h2>
          <p className="diri-body mt-0.5 text-ink-secondary">Choose another month above.</p>
        </section>
      ) : (
        <MonthlyReviewPanelNew
          key={monthStr}
          sprints={sprints}
          monthlyLogs={monthlyLogs}
          promiseLogs={promiseLogs}
          monthStr={monthStr}
          latestReview={latestReview ?? undefined}
        />
      )}
    </Page>
  );
}
