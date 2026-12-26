import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { completeYearlyReviewAction } from "@/actions/yearly-reviews";
import type { YearlyReviewFormData, CompleteYearlyReviewData } from "@/lib/validators/yearly-review";

interface HandleReviewCompletionOptions {
  reviewId: string;
  formData: Partial<YearlyReviewFormData>;
  year: number;
  onSuccess: (redirectPath: string) => void;
  onError: (error: string) => void;
  onSavingChange: (saving: boolean) => void;
}

/** Finishes the review and says where to go next. */
export async function handleReviewCompletion({ reviewId, formData, year, onSuccess, onError, onSavingChange }: HandleReviewCompletionOptions) {
  onSavingChange(true);
  try {
    const result = await completeYearlyReviewAction(reviewId, {
      ...formData,
      year,
      wheelRatings: formData.wheelRatings || {},
      wins: formData.wins || [],
    } as CompleteYearlyReviewData);
    if (!result.success) return onError(result.error || "Failed to complete review");
    // A plan opened before this still holds the wheel from before the review
    usePlanningStore.getState().reset();
    onSuccess(result.redirect || "/dashboard");
  } catch (error) {
    onError(error instanceof Error ? error.message : "Failed to complete review");
  } finally {
    onSavingChange(false);
  }
}
