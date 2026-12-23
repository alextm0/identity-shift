import type { Metadata } from 'next';
import { verifySession } from "@/lib/auth/server";
import { getCompletedYearlyReview } from "@/data-access/yearly-reviews";
import { toYearlyReviewWithTypedFields } from "@/lib/type-helpers";
import { GoTo } from '@/components/layout/go-to';
import { YearlyReviewView } from "@/components/review-wizard/yearly-review-view";

interface ReviewYearPageProps {
    params: Promise<{ year: string }>;
}

export async function generateMetadata(
  { params }: ReviewYearPageProps
): Promise<Metadata> {
  const { year } = await params;
  return {
    title: `${year} review`,
    description: `Review your progress and achievements for ${year}`,
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default async function ReviewYearPage({ params }: ReviewYearPageProps) {
    const session = await verifySession();
    const userId = session.user.id;
    const { year } = await params;
    const yearNum = parseInt(year, 10);

    if (isNaN(yearNum)) {
        return <GoTo href="/dashboard" />;
    }

    // Get completed review for this year
    const review = await getCompletedYearlyReview(userId, yearNum);
    
    if (!review) {
        return <GoTo href="/dashboard" />;
    }

    const typedReview = toYearlyReviewWithTypedFields(review);

    return (
        <YearlyReviewView review={typedReview} year={yearNum} />
    );
}
