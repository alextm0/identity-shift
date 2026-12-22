"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";

interface WizardProgressProps {
    currentStep: number;
    totalSteps: number;
    onExit: () => Promise<void>;
}

export function WizardProgress({ currentStep, totalSteps, onExit }: WizardProgressProps) {
    const [showExitDialog, setShowExitDialog] = useState(false);

    return (
        <div className="space-y-2">
            <div className="flex items-center justify-between gap-4">
                <p className="diri-caption tabular-nums text-ink-secondary">Step {currentStep} of {totalSteps}</p>
                <Button variant="ghost" size="sm" onClick={() => setShowExitDialog(true)} className="-mr-3">Exit</Button>
            </div>
            <div className="flex gap-1" aria-hidden>
                {Array.from({ length: totalSteps }, (_, i) => (
                    <div
                        key={i}
                        className={cn(
                            "h-1 flex-1 rounded-full transition-colors duration-280",
                            i < currentStep ? "bg-ink-secondary" : "bg-fill-active"
                        )}
                    />
                ))}
            </div>

            <ConfirmDialog
                open={showExitDialog}
                onOpenChange={setShowExitDialog}
                title="Exit the review?"
                description="Your answers are saved as a draft. You can continue later from where you left off."
                confirmText="Exit"
                cancelText="Stay here"
                onConfirm={onExit}
            />
        </div>
    );
}
