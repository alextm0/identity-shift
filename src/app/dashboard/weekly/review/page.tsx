import type { Metadata } from "next";
import { WeekReviewSteps } from "@/components/reviews/week-review-steps";
import { Page } from "@/components/layout/page";
import { getWeekReview } from "@/queries/week-review";

export const metadata: Metadata = { title: "Look back at your week" };

export default async function WeekReviewPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const review = await getWeekReview((await searchParams).week);
  return <Page><WeekReviewSteps key={review.week} {...review} /></Page>;
}
