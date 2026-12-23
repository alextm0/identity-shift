"use client";

import { useRouter } from "next/navigation";
import { useReviewStore } from "@/hooks/stores/use-review-store";
import { handleReviewCompletion } from "@/lib/review/completion-handler";
import { REVIEW_WIZARD_STEPS } from "@/lib/constants/review";
import { LIFE_DIMENSIONS } from "@/lib/validators/yearly-review";
import { toast } from "sonner";
import { useCallback } from "react";
import type { YearlyReviewWithTypedFields } from "@/lib/types";

interface UseWizardNavigationProps {
  initialReview: YearlyReviewWithTypedFields;
  year: number;
  isEditMode: boolean;
  /** False when the changes could not be saved. The page says so itself. */
  save: () => Promise<boolean>;
}

export function useWizardNavigation({
  initialReview,
  year,
  isEditMode,
  save
}: UseWizardNavigationProps) {
  const router = useRouter();
  const {
    currentStep,
    setStep,
    markSaving,
    getFormData,
    getChanges,
    markAsSaved,
    reviewId
  } = useReviewStore();

  const handleNextNavigation = useCallback(() => {
    if (currentStep < REVIEW_WIZARD_STEPS) {
      setStep(currentStep + 1);
    }
  }, [currentStep, setStep]);

  const handleBackNavigation = useCallback(() => {
    if (currentStep > 1) {
      setStep(currentStep - 1);
    }
  }, [currentStep, setStep]);

  const canGoNextNavigation = useCallback(() => {
    return currentStep < REVIEW_WIZARD_STEPS;
  }, [currentStep]);

  const canGoBackNavigation = useCallback(() => {
    return currentStep > 1;
  }, [currentStep]);

  const handleNext = useCallback(async () => {
    // Use getState to ensure we have the absolute latest state if needed
    const effectiveReviewId = reviewId || initialReview.id;

    // If not on last step, move to next step
    if (currentStep < REVIEW_WIZARD_STEPS) {
      if (!(await save())) return;
      handleNextNavigation();
    } else {
      // Complete review
      if (!effectiveReviewId) {
        toast.error("Cannot complete review: reviewId is missing.");
        return;
      }

      const formData = { ...getFormData(), ...getChanges() };
      await handleReviewCompletion({
        reviewId: effectiveReviewId,
        formData,
        year,
        currentStep,
        isEditMode,
        onSuccess: (redirectPath) => {
          markAsSaved();
          router.push(redirectPath);
        },
        onError: (error) => {
          console.error("Failed to complete review:", error);
          toast.error("Failed to complete review. Please try again.");
        },
        onSavingChange: markSaving,
      });
    }
  }, [
    currentStep,
    reviewId,
    initialReview.id,
    save,
    handleNextNavigation,
    getFormData,
    getChanges,
    markAsSaved,
    year,
    isEditMode,
    router,
    markSaving
  ]);

  const handleBack = useCallback(() => {
    // The words stay in the browser, and the next save takes them along
    handleBackNavigation();
  }, [handleBackNavigation]);

  const handleExit = useCallback(async () => {
    // Leaving would lose what could not be saved
    if (!(await save())) return;
    router.push("/dashboard");
  }, [save, router]);

  const canGoNext = useCallback((): boolean => {
    // For the last step (Year Snapshot), always allow completion
    if (currentStep === REVIEW_WIZARD_STEPS) {
      return true;
    }

    // Looking back asks nothing, and 0 wins are allowed (hard years happen)
    if (currentStep === 1 || currentStep === 3) {
      return true;
    }

    // For the wheel, check if all dimensions are rated
    if (currentStep === 2) {
      const ratings = getFormData().wheelRatings;
      return !!(ratings && Object.keys(ratings).length === LIFE_DIMENSIONS.length);
    }

    return canGoNextNavigation();
  }, [currentStep, canGoNextNavigation, getFormData]);

  const canGoBack = useCallback(() => {
    return canGoBackNavigation();
  }, [canGoBackNavigation]);

  return {
    handleNext,
    handleBack,
    handleExit,
    canGoNext,
    canGoBack
  };
}
