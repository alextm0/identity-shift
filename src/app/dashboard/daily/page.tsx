
import type { Metadata } from "next";
import { toneFor } from '@/lib/sound/sounds';
import { getRequiredSession } from "@/lib/auth/server";
import { getDailyData } from "@/queries/daily";
import { DailyLogForm } from "@/components/daily/daily-log-form";
import { Page } from "@/components/layout/page";
import { getDashboardData } from "@/queries/dashboard";
import { getSprints } from "@/data-access/sprints";
import { dayKey, formatDay, toStoredDay } from "@/lib/date-utils";
import { sprintsOnDay } from "@/use-cases/day";
import { getUserNow, getUserTimeZone } from "@/lib/user-time-zone";

export const metadata: Metadata = { title: "Day" };

/** The pages a day is opened from, other than Today. */
const FROM = {
  days: { href: "/dashboard/days", label: "Days" },
  week: { href: "/dashboard/weekly", label: "Week" },
  month: { href: "/dashboard/monthly", label: "Month" },
};

/** Back to the week or month that holds the day, which may be an earlier one. */
const backTo = (from: keyof typeof FROM, day: string) => {
  const { href, label } = FROM[from];
  return { href: from === "week" ? `${href}?week=${day}` : from === "month" ? `${href}?month=${day.slice(0, 7)}` : href, label };
};

export default async function DailyPage({ searchParams }: { searchParams: Promise<{ date?: string; from?: string }> }) {
  const params = await searchParams;
  const dateParam = params?.date;

  const { user } = await getRequiredSession();
  const [timeZone, now] = await Promise.all([getUserTimeZone(), getUserNow(user.id)]);
  const today = toStoredDay(now);
  let targetDate = today;
  if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
    const parsed = new Date(`${dateParam}T10:00:00Z`);
    // Future days cannot be logged: proof of what was done, not what is planned.
    if (!isNaN(parsed.getTime()) && parsed <= targetDate) {
      targetDate = parsed;
    }
  }

  const [{ todayLog }, { servedGoals, settings }, sprints] = await Promise.all([
    getDailyData(targetDate),
    getDashboardData(),
    getSprints(user.id),
  ]);

  const [sprint, ...ended] = sprintsOnDay(sprints, dayKey(targetDate));

  const from = params.from && Object.hasOwn(FROM, params.from) ? params.from as keyof typeof FROM : null;
  const dayLink = (days: number) => {
    const key = dayKey(new Date(targetDate.getTime() + days * 86_400_000));
    return { href: `/dashboard/daily?date=${key}${from ? `&from=${from}` : ""}`, label: formatDay(key, "EEE d") };
  };

  return (
    <Page>
      <DailyLogForm
        key={dayKey(targetDate)}
        activeSprint={sprint}
        endedSprints={ended}
        initialData={todayLog}
        targetDate={targetDate}
        timeZone={timeZone}
        yearGoals={servedGoals}
        tone={toneFor(settings, 'dayDone')}
        back={from ? backTo(from, dayKey(targetDate)) : undefined}
        before={dayLink(-1)}
        after={dayKey(targetDate) < dayKey(today) ? dayLink(1) : undefined}
      />
    </Page>
  );
}
