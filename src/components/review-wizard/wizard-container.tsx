"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { saveYearlyReviewProgressAction } from "@/actions/yearly-reviews";
import { PageHeader } from "@/components/layout/page";
import { UnsavedNotice } from "@/components/layout/unsaved-notice";
import { WizardFrame } from "@/components/wizard/wizard-frame";
import { useReviewStore } from "@/hooks/stores/use-review-store";
import { useKeepSaved } from "@/hooks/use-keep-saved";
import { REVIEW_STEP_NAMES } from "@/lib/constants/review";
import { handleReviewCompletion } from "@/lib/review/completion-handler";
import type { YearlyReviewWithTypedFields } from "@/lib/types";
import type { WheelPreset, YearlyReviewFormData } from "@/lib/validators/yearly-review";
import { StepWheelRating } from "./step-wheel-rating";
import { StepWins } from "./step-wins";
import { StepYearSnapshot } from "./step-year-snapshot";

const QUESTIONS: Record<number, (year: number) => { title: string; description?: string }> = {
    1: (year) => ({ title: `How did ${year} go?` }),
    2: () => ({ title: "How did each part feel?", description: "1 is struggling, 10 is thriving." }),
    3: () => ({ title: "What are you proud of?" }),
    4: (year) => ({ title: `Your ${year}` }),
};

interface ReviewWizardContainerProps {
    initialReview: YearlyReviewWithTypedFields;
    year: number;
    defaultWheelPreset?: WheelPreset;
    /** The first step: the plan and the record of the year. */
    lookBack: ReactNode;
}

export function ReviewWizardContainer({ initialReview, year, defaultWheelPreset, lookBack }: ReviewWizardContainerProps) {
    const router = useRouter();
    const { currentStep, reviewId, isDirty, isSaving, loadFromServer, setStep, markSaving, markAsSaved } = useReviewStore();
    const [isFinishing, setIsFinishing] = useState(false);

    // Load initial data - only once on mount
    const hasLoadedRef = useRef(false);

    useEffect(() => {
        if (initialReview && !hasLoadedRef.current) {
            loadFromServer(initialReview, defaultWheelPreset);
            hasLoadedRef.current = true;
        }
    }, [initialReview, defaultWheelPreset, loadFromServer]);

    const id = initialReview.id;
    const getDraft = useCallback(() => {
        const draft = useReviewStore.getState();
        return draft.reviewId === id ? draft : null;
    }, [id]);
    const send = useCallback((changes: Partial<YearlyReviewFormData>) => saveYearlyReviewProgressAction(id, changes), [id]);
    const { save, failed } = useKeepSaved({ getDraft, send, isDirty, isSaving, paused: isFinishing });

    // Until the draft is in the store, the store still holds the first step or an older review.
    const step = reviewId === id ? currentStep : initialReview.currentStep;
    const { title, description } = (QUESTIONS[step] ?? QUESTIONS[1])(year);

    const finish = async () => {
        setIsFinishing(true);
        try {
            // Taken before the save, after which nothing counts as changed: an emptied note has to go along as emptied
            const written = useReviewStore.getState().getChanges();
            // A save that is still on its way must not arrive after the finished review
            await save();
            const { getFormData, getChanges } = useReviewStore.getState();
            await handleReviewCompletion({
                reviewId: id,
                formData: { ...getFormData(), ...written, ...getChanges() },
                year,
                onSuccess: (path) => {
                    markAsSaved();
                    router.push(path);
                },
                onError: (error) => {
                    console.error("Failed to complete review:", error);
                    toast.error("Your review could not be finished. Try again.");
                },
                onSavingChange: markSaving,
            });
        } finally {
            setIsFinishing(false);
        }
    };

    // Moves at once. The save goes on behind it, and says so when it fails
    const goTo = (next: number) => {
        setStep(next);
        void save();
    };

    const exit = async () => {
        // Leaving would lose what could not be saved
        if (!(await save())) return;
        router.push("/dashboard");
    };

    return (
        <WizardFrame
            label="Yearly review"
            steps={REVIEW_STEP_NAMES}
            step={step}
            onStep={goTo}
            doneLabel="Finish review"
            onDone={finish}
            isFinishing={isFinishing}
            exit={{ title: "Exit the review?", description: "Your answers are saved, so you can carry on later.", onExit: exit }}
            notice={failed && <UnsavedNotice onRetry={save} />}
        >
            <PageHeader title={title} description={description} />
            {step === 2 ? <StepWheelRating /> : step === 3 ? <StepWins /> : step === 4 ? <StepYearSnapshot year={year} /> : lookBack}
        </WizardFrame>
    );
}
