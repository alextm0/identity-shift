"use client";

import { useState } from "react";
import { DotLoader } from "@/components/motion/dot-loader";
import { Button } from "@/components/ui/button";

interface WizardNavigationProps {
    currentStep: number;
    totalSteps: number;
    onBack: () => void;
    onNext: () => Promise<void>;
    canGoBack: boolean;
    canGoNext: boolean;
    isSaving?: boolean;
    isEditMode?: boolean;
    /** Short reason shown under the buttons while Next is disabled */
    disabledHint?: string;
}

export function WizardNavigation({
    currentStep,
    totalSteps,
    onBack,
    onNext,
    canGoBack,
    canGoNext,
    isSaving,
    disabledHint,
    isEditMode = false,
}: WizardNavigationProps) {
    const [isPending, setIsPending] = useState(false);
    const isLastStep = currentStep === totalSteps;

    const handleNext = async () => {
        setIsPending(true);
        try {
            await onNext();
        } finally {
            setIsPending(false);
        }
    };

    return (
        // On a phone it stays above the thumb while the step scrolls.
        <div className="border-t border-border bg-surface-1 pt-4 max-md:sticky max-md:bottom-0 max-md:z-10 max-md:-mx-4 max-md:-mb-6 max-md:mt-auto max-md:px-4 max-md:pb-[calc(1rem+env(safe-area-inset-bottom))] max-md:pt-3 sm:max-md:-mx-6 sm:max-md:px-6">
            <div className="flex items-center justify-between gap-4">
                {canGoBack ? (
                    <Button variant="ghost" onClick={onBack} disabled={isSaving} className="-ml-[var(--control-pad-x)]">Back</Button>
                ) : <span />}
                <Button onClick={handleNext} disabled={!canGoNext || isSaving}>
                    {isPending && <DotLoader label="Saving" />}
                    {isLastStep ? (isEditMode ? "Save changes" : "Complete review") : "Next"}
                </Button>
            </div>
            {disabledHint && !canGoNext && (
                <p className="diri-caption mt-2 text-right text-ink-secondary">{disabledHint}</p>
            )}
        </div>
    );
}
