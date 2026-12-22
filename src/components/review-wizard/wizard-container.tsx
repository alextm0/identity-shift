"use client";

import { useEffect, useRef, useCallback, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { useReviewStore } from "@/hooks/stores/use-review-store";
import { saveYearlyReviewProgressAction } from "@/actions/yearly-reviews";
import { Page, PageHeader } from "@/components/layout/page";
import { SPRING_SHEET } from "@/lib/motion/springs";
import { WizardProgress } from "./wizard-progress";
import { WizardNavigation } from "./wizard-navigation";
import { StepWheelRating } from "./step-wheel-rating";
import { StepWins } from "./step-wins";
import { StepYearSnapshot } from "./step-year-snapshot";
import type { YearlyReviewWithTypedFields } from "@/lib/types";
import { REVIEW_WIZARD_STEPS } from "@/lib/constants/review";
import { useAutoSave } from "@/hooks/use-auto-save";
import { useWizardNavigation } from "@/hooks/use-wizard-navigation";

const STEP_TEXT: Record<number, { title: string; description: (year: number) => string }> = {
    1: {
        title: "Look back",
        description: (year) => `What you set out to do in ${year}, and what you did.`,
    },
    2: {
        title: "Wheel of life",
        description: (year) => `How was each part of your life in ${year}? 1 is struggling, 5 is baseline, 10 is thriving.`,
    },
    3: {
        title: "Wins",
        description: (year) => `Short, concrete entries of what went well in ${year}.`,
    },
    4: {
        title: "Year snapshot",
        description: (year) => `Your ${year} in one place. You can change it later.`,
    },
};

interface ReviewWizardContainerProps {
    initialReview: YearlyReviewWithTypedFields;
    year: number;
    isEditMode?: boolean;
    /** The first step: the plan and the record of the year. */
    lookBack: ReactNode;
}

export function ReviewWizardContainer({ initialReview, year, isEditMode = false, lookBack }: ReviewWizardContainerProps) {
    const {
        currentStep,
        reviewId,
        isDirty,
        isSaving,
        wheelRatings,
        wheelWins,
        wheelGaps,
        wins,
        otherDetails,
        loadFromServer,
        markSaving,
        markClean,
        getFormData,
    } = useReviewStore();

    // Load initial data - only once on mount
    const hasLoadedRef = useRef(false);

    useEffect(() => {
        if (initialReview && !hasLoadedRef.current) {
            loadFromServer(initialReview);
            hasLoadedRef.current = true;
        }
    }, [initialReview, loadFromServer]);

    // Auto-save function
    const autoSave = useCallback(async () => {
        const effectiveReviewId = reviewId || initialReview.id;
        if (!effectiveReviewId || !isDirty) return;

        markSaving(true);
        try {
            const formData = getFormData();
            const result = await saveYearlyReviewProgressAction(effectiveReviewId, {
                ...formData,
                year,
                currentStep,
            });

            if (result.success) {
                // Mark as not dirty after successful save
                markClean();
            }
        } catch (error) {
            console.error("Failed to auto-save:", error);
        } finally {
            markSaving(false);
        }
    }, [reviewId, isDirty, year, currentStep, getFormData, markSaving, markClean, initialReview.id]);

    // Use auto-save hook
    useAutoSave({
        onSave: autoSave,
        isDirty,
        enabled: !!(reviewId || initialReview.id),
        dependencies: [
            wheelRatings,
            wheelWins,
            wheelGaps,
            wins,
            otherDetails,
        ],
    });

    // Use wizard navigation hook
    const {
        handleNext,
        handleBack,
        handleExit,
        canGoNext,
        canGoBack
    } = useWizardNavigation({
        initialReview,
        year,
        isEditMode,
        autoSave
    });

    // Until the draft is in the store, the store still holds the first step or an older review.
    const step = reviewId === initialReview.id ? currentStep : initialReview.currentStep;

    // Steps slide the way you go. The first one is simply there.
    const [shown, setShown] = useState({ step, direction: 0 });
    if (shown.step !== step) {
        setShown({ step, direction: step > shown.step ? 1 : -1 });
    }

    // A step begins at its title, also when the one before it was scrolled down.
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [step]);

    const { title, description } = STEP_TEXT[step] ?? STEP_TEXT[1];

    const renderStep = () => {
        switch (step) {
            case 1:
                return lookBack;
            case 2:
                return <StepWheelRating />;
            case 3:
                return <StepWins />;
            case 4:
                return <StepYearSnapshot year={year} />;
            default:
                return null;
        }
    };

    return (
        <Page className="flex flex-1 flex-col gap-8 space-y-0">
            <WizardProgress currentStep={step} totalSteps={REVIEW_WIZARD_STEPS} onExit={handleExit} />

            <motion.div
                key={step}
                initial={shown.direction === 0 ? false : { opacity: 0, x: 16 * shown.direction }}
                animate={{ opacity: 1, x: 0 }}
                transition={SPRING_SHEET}
                className="space-y-8"
            >
                <PageHeader title={title} description={description(year)} />
                {renderStep()}
            </motion.div>

            <WizardNavigation
                currentStep={step}
                totalSteps={REVIEW_WIZARD_STEPS}
                onBack={handleBack}
                onNext={handleNext}
                canGoBack={canGoBack()}
                canGoNext={canGoNext()}
                isSaving={isSaving}
                disabledHint={step === 2 ? "Rate every life area to continue" : undefined}
                isEditMode={isEditMode}
            />
        </Page>
    );
}
