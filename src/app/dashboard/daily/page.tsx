
import { getDailyData } from "@/queries/daily";
import { DailyLogForm } from "@/components/daily/daily-log-form";
import { getDashboardData } from "@/queries/dashboard";
import { appNow } from "@/lib/date-utils";

export default async function DailyPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const params = await searchParams;
  const dateParam = params?.date;

  // Today in the app timezone, as noon UTC of that calendar day so any browser
  // timezone shows the same date and the server normalizes it to the same day.
  const t = appNow();
  let targetDate = new Date(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate(), 12));
  if (dateParam) {
    const parsed = new Date(dateParam + 'T00:00:00');
    // Future days cannot be logged: proof of what was done, not what is planned.
    if (!isNaN(parsed.getTime()) && parsed <= targetDate) {
      targetDate = parsed;
    }
  }

  const [{ todayLog }, { activeSprint }] = await Promise.all([
    getDailyData(targetDate),
    getDashboardData(),
  ]);

  return (
    <div className="max-w-5xl mx-auto py-12 px-4 md:px-6">
      <DailyLogForm activeSprint={activeSprint ?? undefined} initialData={todayLog} targetDate={targetDate} />
    </div>
  );
}

