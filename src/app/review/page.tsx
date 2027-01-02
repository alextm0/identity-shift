import type { Metadata } from 'next';
import { verifySession } from "@/lib/auth/server";
import { getOrCreateYearlyReview } from "@/data-access/yearly-reviews";
import { getSettings } from "@/data-access/settings";
import { toYearlyReviewWithTypedFields } from "@/lib/type-helpers";
import { GoTo } from '@/components/layout/go-to';
import { Page } from "@/components/layout/page";
import { ReviewHeader } from "@/components/review-wizard/review-header";
import { ReviewWizardContainer } from "@/components/review-wizard/wizard-container";
import { EditableWheelSection } from "@/components/review-wizard/editable-wheel-section";
import { EditableWinsSection } from "@/components/review-wizard/editable-wins-section";
import { EditableDetailsSection } from "@/components/review-wizard/editable-details-section";
import { LookBack } from "@/components/year/look-back";
import { getYearRecord } from "@/queries/year";
import { getUserNow } from "@/lib/user-time-zone";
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
    const now = await getUserNow(userId);
    const { reviewYear: CURRENT_YEAR } = getCurrentReviewAndPlanningYears(now);
    const editMode = params.edit === 'true';
    const yearParam = params.year ? parseInt(params.year, 10) : CURRENT_YEAR;
    const reviewYear = isNaN(yearParam) ? CURRENT_YEAR : yearParam;

    const [review, settings] = await Promise.all([
        getOrCreateYearlyReview(userId, reviewYear),
        getSettings(userId),
    ]);

    if (!review) {
        return <GoTo href="/dashboard" />;
    }

    // A finished review opens as it is, not at step one
    if (review.status === 'completed' && !editMode) {
        return <GoTo href={`/review/${reviewYear}`} />;
    }

    // Convert to typed format and ensure only serializable data is passed to Client Components
    const serializableReview = toYearlyReviewWithTypedFields(review);

    if (editMode) {
        return (
            <Page>
                <ReviewHeader description={reviewYear} />
                <EditableWheelSection reviewId={serializableReview.id} initialRatings={serializableReview.wheelRatings} defaultPreset={settings.wheelPreset} />
                <EditableWinsSection reviewId={serializableReview.id} initialWins={serializableReview.wins} />
                <EditableDetailsSection reviewId={serializableReview.id} initialDetails={serializableReview.otherDetails ?? null} />
            </Page>
        );
    }

    const { plan, record } = await getYearRecord(userId, reviewYear, now);

    // Otherwise, render the step-by-step wizard
    return (
        <ReviewWizardContainer
            initialReview={serializableReview}
            year={reviewYear}
            defaultWheelPreset={settings.wheelPreset}
            lookBack={<LookBack year={reviewYear} plan={plan} record={record} />}
        />
    );
}
