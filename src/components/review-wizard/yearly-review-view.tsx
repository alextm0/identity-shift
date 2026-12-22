"use client";

import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { deleteYearlyReviewAction } from "@/actions/yearly-reviews";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { YearlyReviewWithTypedFields } from "@/lib/types";
import { format } from "date-fns";
import { analyzeDimensions } from "@/lib/utils/dimension-analysis";
import { EditableWheelSection } from "./editable-wheel-section";
import { EditableWinsSection } from "./editable-wins-section";
import { EditableDetailsSection } from "./editable-details-section";
import { ReviewHeader } from "./review-header";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "sonner";

interface YearlyReviewViewProps {
    review: YearlyReviewWithTypedFields;
    year: number;
}

export function YearlyReviewView({ review, year }: YearlyReviewViewProps) {
    const router = useRouter();
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const handleDelete = async () => {
        setIsDeleting(true);
        try {
            const result = await deleteYearlyReviewAction(review.id);
            if (result.success) {
                toast.success("Review deleted");
                router.push("/dashboard");
            } else {
                toast.error(result.error || "Failed to delete review");
                setIsDeleting(false);
            }
        } catch {
            toast.error("Failed to delete review");
            setIsDeleting(false);
        }
    };

    const { weakDimensions, strongDimensions } = analyzeDimensions(review.wheelRatings);

    return (
        <Page>
            <ReviewHeader
                description={
                    review.completedAt ? `${year}. Completed ${format(new Date(review.completedAt), "MMMM d, yyyy")}` : year
                }
            />

            <EditableWheelSection
                reviewId={review.id}
                initialRatings={review.wheelRatings}
                showWeakStrong={true}
                highlightedArea={weakDimensions[0]?.key || null}
                weakDimensions={weakDimensions}
                strongDimensions={strongDimensions}
            />

            <EditableWinsSection
                reviewId={review.id}
                initialWins={review.wins || []}
            />

            <EditableDetailsSection
                reviewId={review.id}
                initialDetails={review.otherDetails ?? null}
            />

            <div className="border-t border-border pt-6">
                <Button onClick={() => setShowDeleteDialog(true)} variant="ghost" className="-ml-[var(--control-pad-x)]">
                    Reset review
                </Button>
            </div>

            <ConfirmDialog
                open={showDeleteDialog}
                onOpenChange={setShowDeleteDialog}
                title="Reset review?"
                description={`This permanently removes your ${year} ratings, wins and details. You can start again from the beginning.`}
                confirmText="Reset review"
                cancelText="Cancel"
                onConfirm={handleDelete}
                variant="destructive"
                isLoading={isDeleting}
            />
        </Page>
    );
}
