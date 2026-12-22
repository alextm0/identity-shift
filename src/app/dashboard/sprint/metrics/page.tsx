import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getSprintMetricsData } from "@/queries/sprint-metrics";
import { Page, PageHeader } from "@/components/layout/page";
import { SprintMetricsPanel } from "@/components/sprints/sprint-metrics-panel";
import { Button } from "@/components/ui/button";
import { LinkList } from "@/components/ui/link-list";
import { getUserNow } from "@/lib/user-time-zone";

export const metadata: Metadata = {
  title: 'Numbers',
  description: 'What you kept and logged in each experiment',
};

export default async function SprintMetricsPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const params = await searchParams;
  const { sprint, dailyLogs, promiseLogs, allSprints, userId } = await getSprintMetricsData(params.id);
  const now = await getUserNow(userId);
  const others = allSprints.filter((s) => s.id !== sprint?.id);

  return (
    <Page>
      <div>
        <Button asChild variant="ghost" className="-mt-2 mb-1 -ml-3">
          <Link href="/dashboard/sprint">
            <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
            Experiment
          </Link>
        </Button>
        <PageHeader title="Numbers" description={sprint?.name} />
      </div>

      {sprint ? (
        <SprintMetricsPanel sprint={sprint} dailyLogs={dailyLogs} promiseLogs={promiseLogs} now={now} />
      ) : (
        <section className="diri-surface-2 rounded-2xl p-5">
          <h2 className="diri-title text-ink">{others.length > 0 ? "Nothing is running" : "No numbers yet"}</h2>
          <p className="diri-body mt-0.5 mb-4 text-ink-secondary">Start an experiment and log a few days.</p>
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link href="/dashboard/start">Start an experiment</Link>
          </Button>
        </section>
      )}

      {others.length > 0 && (
        <section aria-labelledby="others-title" className="space-y-3">
          <h2 id="others-title" className="diri-title text-ink">Other experiments</h2>
          <LinkList links={others.map((s) => ({ href: `/dashboard/sprint/metrics?id=${s.id}`, label: s.name }))} />
        </section>
      )}

      <section aria-labelledby="lookback-title" className="space-y-3">
        <h2 id="lookback-title" className="diri-title text-ink">Look back</h2>
        <LinkList
          links={[
            { href: "/dashboard/weekly", label: "Weekly review" },
            { href: "/dashboard/monthly", label: "Monthly review" },
          ]}
        />
      </section>
    </Page>
  );
}
