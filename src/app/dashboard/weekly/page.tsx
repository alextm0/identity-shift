import type { Metadata } from "next";
import { format, getISOWeek, startOfWeek } from "date-fns";
import { Page, PageHeader } from "@/components/layout/page";
import { WeeklyReviewPanel } from "@/components/reviews/weekly-review-panel";
import { getWeeklyData } from "@/queries/weekly";

export const metadata: Metadata = { title: "Weekly review" };

export default async function WeeklyReviewPage() {
  const { activeSprint, weeklyLogs, promiseLogs, allReviews, review, weekEnd } = await getWeeklyData();
  const weekStart = startOfWeek(weekEnd, { weekStartsOn: 1 });

  return (
    <Page>
      <PageHeader
        title="Weekly review"
        description={`Week ${getISOWeek(weekEnd)}, ${format(weekStart, "MMM d")} to ${format(weekEnd, "MMM d, yyyy")}`}
      />
      <WeeklyReviewPanel
        activeSprint={activeSprint || undefined}
        weeklyLogs={weeklyLogs}
        promiseLogs={promiseLogs}
        allReviews={allReviews}
        review={review}
      />
    </Page>
  );
}
