import type { Metadata } from 'next';
import { redirect } from "next/navigation";
import { verifySession } from "@/lib/auth/server";
import { getOrCreateYearlyReview } from "@/data-access/yearly-reviews";
import { toYearlyReviewWithTypedFields } from "@/lib/type-helpers";
import { Page } from "@/components/layout/page";
import { ReviewHeader } from "@/components/review-wizard/review-header";
import { ReviewWizardContainer } from "@/components/review-wizard/wizard-container";
import { EditableWheelSection } from "@/components/review-wizard/editable-wheel-section";
import { EditableWinsSection } from "@/components/review-wizard/editable-wins-section";
import { EditableDetailsSection } from "@/components/review-wizard/editable-details-section";
import { getCurrentReviewAndPlanningYears } from "@/lib/date-utils";

export const metadata: Metadata = {
    title: 'Yearly review',
    description: 'Review your year and plan for the next',
    robots: {
        index: false,
        follow: false,
    },
};

interface ReviewPageProps {
    searchParams: Promise<{ edit?: string; year?: string }>;
}

export default async function ReviewPage({ searchParams }: ReviewPageProps) {
    const session = await verifySession();
    const userId = session.user.id;
    const params = await searchParams;
    const { reviewYear: CURRENT_YEAR } = getCurrentReviewAndPlanningYears();
    const editMode = params.edit === 'true';
    const yearParam = params.year ? parseInt(params.year, 10) : CURRENT_YEAR;
    const reviewYear = isNaN(yearParam) ? CURRENT_YEAR : yearParam;

    const review = await getOrCreateYearlyReview(userId, reviewYear);

    if (!review) {
        redirect('/dashboard');
    }

    // If review is already completed and not in edit mode, redirect to dashboard
    if (review.status === 'completed' && !editMode) {
        redirect('/dashboard');
    }

    // Convert to typed format and ensure only serializable data is passed to Client Components
    const serializableReview = toYearlyReviewWithTypedFields(review);

    if (editMode) {
        return (
            <Page>
                <ReviewHeader description={reviewYear} />
                <EditableWheelSection reviewId={serializableReview.id} initialRatings={serializableReview.wheelRatings} />
                <EditableWinsSection reviewId={serializableReview.id} initialWins={serializableReview.wins} />
                <EditableDetailsSection reviewId={serializableReview.id} initialDetails={serializableReview.otherDetails ?? null} />
            </Page>
        );
    }

    // Otherwise, render the step-by-step wizard
    return (
        <ReviewWizardContainer
            initialReview={serializableReview}
            year={reviewYear}
            isEditMode={editMode}
        />
    );
}
