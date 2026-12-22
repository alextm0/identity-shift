import { DotLoader } from "@/components/motion/dot-loader";
import { cn } from "@/lib/utils";

interface WizardProgressProps {
    currentStep: number;
    totalSteps: number;
    currentStepTime?: string;
    isSaving?: boolean;
    children?: React.ReactNode;
}

export function WizardProgress({ currentStep, totalSteps, currentStepTime, isSaving, children }: WizardProgressProps) {
    return (
        <div className="space-y-2">
            <div className="flex min-h-[var(--control-h)] items-center justify-between gap-4">
                <p className="diri-caption flex items-center gap-2 tabular-nums text-ink-secondary">
                    <span>Step {currentStep} of {totalSteps}</span>
                    {currentStepTime && <span className="text-ink-muted">{currentStepTime}</span>}
                </p>
                <div className="flex items-center gap-3">
                    {isSaving && (
                        <span className="diri-caption flex items-center gap-2 text-ink-muted">
                            <DotLoader size={12} label="" /> Saving
                        </span>
                    )}
                    {children}
                </div>
            </div>

            <div
                role="progressbar"
                aria-label="Yearly plan"
                aria-valuemin={1}
                aria-valuemax={totalSteps}
                aria-valuenow={currentStep}
                aria-valuetext={`Step ${currentStep} of ${totalSteps}`}
                className="flex gap-1"
            >
                {Array.from({ length: totalSteps }, (_, i) => (
                    <span
                        key={i}
                        className={cn(
                            "h-1 flex-1 rounded-full transition-colors duration-280",
                            i < currentStep ? "bg-primary" : "bg-fill-active"
                        )}
                    />
                ))}
            </div>
        </div>
    );
}
