import { DotLoader } from "@/components/motion/dot-loader";
import { Button } from "@/components/ui/button";

interface WizardNavigationProps {
    isLastStep: boolean;
    onBack: () => void;
    onNext: () => void;
    onSkip?: () => void;
    canGoBack: boolean;
    canGoNext: boolean;
    isSaving?: boolean;
    /** The finished plan is on its way */
    isCompleting?: boolean;
    /** Why Next is disabled */
    disabledHint?: string;
}

export function WizardNavigation({
    isLastStep,
    onBack,
    onNext,
    onSkip,
    canGoBack,
    canGoNext,
    isSaving,
    isCompleting,
    disabledHint,
}: WizardNavigationProps) {
    return (
        <div className="space-y-3 border-t border-border pt-4">
            <div className="flex items-center justify-between gap-2">
                <div>
                    {canGoBack && (
                        <Button variant="ghost" onClick={onBack} disabled={isSaving} className="-ml-[var(--control-pad-x)]">
                            Back
                        </Button>
                    )}
                </div>
                <div className="flex items-center gap-2">
                    {onSkip && (
                        <Button variant="ghost" onClick={onSkip}>
                            Skip for now
                        </Button>
                    )}
                    <Button
                        onClick={onNext}
                        disabled={!canGoNext || isSaving || isCompleting}
                        aria-describedby={canGoNext ? undefined : "wizard-hint"}
                        className="min-w-24"
                    >
                        {isCompleting && <DotLoader label="Saving" />}
                        {isLastStep ? "Complete plan" : "Next"}
                    </Button>
                </div>
            </div>

            {disabledHint && !canGoNext && (
                <p id="wizard-hint" className="diri-caption text-right text-ink-secondary">
                    {disabledHint}
                </p>
            )}
        </div>
    );
}
