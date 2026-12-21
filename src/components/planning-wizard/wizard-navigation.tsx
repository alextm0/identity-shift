"use client";

import { Button } from "@/components/ui/button";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

interface WizardNavigationProps {
    isLastStep: boolean;
    onBack: () => void;
    onNext: () => void;
    onExit: () => void;
    onSkip?: () => void;
    canGoBack: boolean;
    canGoNext: boolean;
    isSaving?: boolean;
    /** Short reason shown under the buttons while Continue is disabled */
    disabledHint?: string;
    className?: string;
}


export function WizardNavigation({
    isLastStep,
    onBack,
    onNext,
    onExit,
    onSkip,
    canGoBack,
    canGoNext,
    isSaving,
    disabledHint,
    className,
}: WizardNavigationProps) {
    const [showExitDialog, setShowExitDialog] = useState(false);

    return (
        <>
            <div className={cn("flex flex-wrap items-center justify-between gap-y-3 pt-8 border-t border-white/5", className)}>
                {/* Exit button */}
                <button
                    onClick={() => setShowExitDialog(true)}
                    className="flex items-center gap-2 text-xs font-mono text-white/40 hover:text-white/60 uppercase tracking-widest transition-colors"
                >
                    <X className="h-4 w-4" />
                    Exit
                </button>

                {/* Navigation buttons */}
                <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-4">
                    {onSkip && (
                        <button
                            onClick={onSkip}
                            className="text-xs font-mono text-white/20 hover:text-white/40 uppercase tracking-widest transition-colors sm:mr-2 whitespace-nowrap"
                        >
                            Skip for now
                        </button>
                    )}

                    {canGoBack && (
                        <Button
                            variant="outline"
                            onClick={onBack}
                            disabled={isSaving}
                            className="font-mono text-xs uppercase tracking-widest"
                        >
                            <ArrowLeft className="h-4 w-4 mr-2" />
                            Back
                        </Button>
                    )}

                    <Button
                        onClick={onNext}
                        disabled={!canGoNext || isSaving}
                        className="font-mono text-xs uppercase tracking-widest"
                    >
                        {isLastStep ? (
                            "Complete Planning"
                        ) : (
                            <>
                                Continue
                                <ArrowRight className="h-4 w-4 ml-2" />
                            </>
                        )}
                    </Button>
                </div>

            </div>

            {disabledHint && !canGoNext && (
                <p className="mt-3 text-right text-xs font-mono uppercase tracking-widest text-white/40">
                    {disabledHint}
                </p>
            )}

            <ConfirmDialog
                open={showExitDialog}
                onOpenChange={setShowExitDialog}
                title="Exit Planning?"
                description="Your progress will be saved as a draft. You can continue later from where you left off."
                confirmText="Exit"
                cancelText="Continue Planning"
                onConfirm={onExit}
                variant="destructive"
            />
        </>
    );
}
