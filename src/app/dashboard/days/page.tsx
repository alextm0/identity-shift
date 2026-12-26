import type { Metadata } from "next";
import Link from "next/link";
import { DaysList } from "@/components/days/days-list";
import { Page, PageHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { getDays } from "@/queries/days";

export const metadata: Metadata = { title: "Days", description: "Every day you recorded" };

export default async function DaysPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const [{ view }, { today, days }] = await Promise.all([searchParams, getDays()]);
  return (
    <Page className="lg:max-w-4xl">
      <PageHeader title="Days">
        <Button asChild variant="outline"><Link href={`/dashboard/daily?date=${today}&from=days`}>Write about today</Link></Button>
      </PageHeader>
      {days.length > 0 ? <DaysList days={days} today={today} initialView={view === "wins" ? "wins" : "all"} /> : (
        <p className="diri-body text-ink-secondary">
          Your days appear here once you mark or write something. You can also{" "}
          <Link href="/dashboard/import" className="text-link underline-offset-2 hover:underline">import what you have</Link>.
        </p>
      )}
    </Page>
  );
}
