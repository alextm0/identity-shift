
import type { Metadata } from "next";
import { getDailyData } from "@/queries/daily";
import { DailyLogForm } from "@/components/daily/daily-log-form";
import { Page } from "@/components/layout/page";
import { getDashboardData } from "@/queries/dashboard";
import { appNow, toStoredDay } from "@/lib/date-utils";
import { getUserTimeZone } from "@/lib/user-time-zone";

export const metadata: Metadata = { title: "Log" };

export default async function DailyPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const params = await searchParams;
  const dateParam = params?.date;

  const timeZone = await getUserTimeZone();
  let targetDate = toStoredDay(appNow(timeZone));
  if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
    const parsed = new Date(`${dateParam}T10:00:00Z`);
    // Future days cannot be logged: proof of what was done, not what is planned.
    if (!isNaN(parsed.getTime()) && parsed <= targetDate) {
      targetDate = parsed;
    }
  }

  const [{ todayLog }, { activeSprint, servedGoals }] = await Promise.all([
    getDailyData(targetDate),
    getDashboardData(),
  ]);

  return (
    <Page>
      <DailyLogForm activeSprint={activeSprint ?? undefined} initialData={todayLog} targetDate={targetDate} timeZone={timeZone} yearGoals={servedGoals} />
    </Page>
  );
}
