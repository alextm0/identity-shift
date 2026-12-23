
import type { Metadata } from "next";
import { getRequiredSession } from "@/lib/auth/server";
import { getDailyData } from "@/queries/daily";
import { DailyLogForm } from "@/components/daily/daily-log-form";
import { Page } from "@/components/layout/page";
import { getDashboardData } from "@/queries/dashboard";
import { toStoredDay } from "@/lib/date-utils";
import { getUserNow, getUserTimeZone } from "@/lib/user-time-zone";

export const metadata: Metadata = { title: "Log" };

export default async function DailyPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const params = await searchParams;
  const dateParam = params?.date;

  const { user } = await getRequiredSession();
  const [timeZone, now] = await Promise.all([getUserTimeZone(), getUserNow(user.id)]);
  let targetDate = toStoredDay(now);
  if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
    const parsed = new Date(`${dateParam}T10:00:00Z`);
    // Future days cannot be logged: proof of what was done, not what is planned.
    if (!isNaN(parsed.getTime()) && parsed <= targetDate) {
      targetDate = parsed;
    }
  }

  const [{ todayLog }, { activeSprint, upcomingSprints, servedGoals, settings }] = await Promise.all([
    getDailyData(targetDate),
    getDashboardData(),
  ]);

  return (
    <Page>
      <DailyLogForm activeSprint={activeSprint ?? undefined} upcomingSprint={upcomingSprints[0]} initialData={todayLog} targetDate={targetDate} timeZone={timeZone} yearGoals={servedGoals} sounds={settings.sounds} />
    </Page>
  );
}
