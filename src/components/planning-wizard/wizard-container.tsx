"use client";

import { useEffect, useCallback, lazy, Suspense, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { useShallow } from "zustand/react/shallow";
import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { savePlanningProgressAction } from "@/actions/planning";
import { usePlanningCompletion } from "@/hooks/use-planning-completion";
import { useKeepSaved } from "@/hooks/use-keep-saved";
import { Page, PageLoading } from "@/components/layout/page";
import { UnsavedNotice } from "@/components/layout/unsaved-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SPRING_SHEET } from "@/lib/motion/springs";
import { WizardProgress } from "./wizard-progress";
import { WizardNavigation } from "./wizard-navigation";
import type { PlanningWithTypedFields } from "@/lib/types";
import { PLANNING_STEPS } from "@/lib/constants/planning";
import { PlanningStatus, type PlanningFormData } from "@/lib/validators/planning";

interface PlanningWizardContainerProps {
    initialPlanning: PlanningWithTypedFields;
    isEditMode?: boolean;
}

const STEP_LOADERS: Record<number, () => Promise<{ default: React.ComponentType }>> = {
    1: () => import('./steps/brain-dump').then(module => ({ default: module.BrainDumpStep })),
    2: () => import('./steps/future-identity').then(module => ({ default: module.FutureIdentityStep })),
    3: () => import('./steps/wheel-vision').then(module => ({ default: module.WheelVisionStep })),
    4: () => import('./steps/goal-backlog').then(module => ({ default: module.GoalBacklogStep })),
    5: () => import('./steps/annual-goals').then(module => ({ default: module.AnnualGoalsStep })),
    6: () => import('./steps/goal-details').then(module => ({ default: module.GoalDetailsStep })),
    7: () => import('./steps/anti-vision').then(module => ({ default: module.AntiVisionStep })),
    8: () => import('./steps/future-you-letter').then(module => ({ default: module.FutureLetterStep })),
    9: () => import('./steps/commitment').then(module => ({ default: module.CommitmentStep })),
};

const STEP_COMPONENTS = Object.fromEntries(
    Object.entries(STEP_LOADERS).map(([step, load]) => [step, lazy(load)])
);

/** Why Next is disabled */
const DISABLED_HINTS: Record<number, string> = {
    4: "Add at least one goal to continue",
    5: "Select at least one goal to continue",
    6: "Every goal needs a definition of done",
    7: "Add at least 3 to continue",
    9: "Sign to complete the plan",
};

export function PlanningWizardContainer({ initialPlanning, isEditMode = false }: PlanningWizardContainerProps) {
    const router = useRouter();
    const id = initialPlanning.id;
    const initial = useRef(initialPlanning);
    const [showExitDialog, setShowExitDialog] = useState(false);
    const [isCompleting, setIsCompleting] = useState(false);
    const [direction, setDirection] = useState(0);

    // Actions are stable and don't need re-renders
    const loadFromServer = usePlanningStore(state => state.loadFromServer);
    const markAsSaved = usePlanningStore(state => state.markAsSaved);
    const nextStep = usePlanningStore(state => state.nextStep);
    const prevStep = usePlanningStore(state => state.prevStep);

    // Reactive values with shallow comparison to prevent infinite loops
    const {
        planningId,
        currentStep,
        isDirty,
        isSaving,
        canGoNext,
        canGoBack,
    } = usePlanningStore(useShallow(state => ({
        planningId: state.planningId,
        currentStep: state.currentStep,
        isDirty: state.isDirty,
        isSaving: state.isSaving,
        canGoNext: state.canGoNext(),
        canGoBack: state.canGoBack(),
    })));

    const isLastStep = currentStep === PLANNING_STEPS.length;

    const { complete, error, setError } = usePlanningCompletion({
        planningId,
        initialPlanningId: id,
        isEditMode,
    });

    // Every visit starts from what the server has. Not after each save: that would change the text under the cursor.
    useEffect(() => {
        loadFromServer(initial.current);
    }, [loadFromServer]);

    // The next step is ready before it is asked for
    useEffect(() => {
        void STEP_LOADERS[currentStep + 1]?.();
    }, [currentStep]);

    const getDraft = useCallback(() => {
        const draft = usePlanningStore.getState();
        return draft.planningId === id ? draft : null;
    }, [id]);
    const send = useCallback((changes: Partial<PlanningFormData>) => savePlanningProgressAction(id, changes), [id]);
    const { save, failed } = useKeepSaved({ getDraft, send, isDirty, isSaving, paused: isCompleting });

    /** A new step starts at its title, not where the last one was scrolled to. */
    const turnPage = (to: 1 | -1) => {
        setDirection(to);
        setError(null);
        window.scrollTo(0, 0);
    };

    const handleNext = async () => {
        if (isLastStep) {
            setIsCompleting(true);
            if (await complete()) {
                // The store still says draft, and an auto-save would write that over the finished plan
                usePlanningStore.setState({ status: PlanningStatus.COMPLETED });
                markAsSaved();
            } else {
                setIsCompleting(false);
            }
        } else {
            turnPage(1);
            nextStep();
            if (isDirty) await save();
        }
    };

    const handleSkip = () => {
        turnPage(1);
        nextStep();
    };

    const handleBack = () => {
        turnPage(-1);
        prevStep();
    };

    const handleExit = async () => {
        // The message says what is wrong, and leaving would lose the last changes
        if (!(await save())) return;
        router.push("/dashboard");
    };

    const StepComponent = STEP_COMPONENTS[currentStep];

    // Until this plan is loaded, the store is empty or holds another one
    if (planningId !== id) return <PageLoading />;

    return (
        <Page>
            <WizardProgress
                currentStep={currentStep}
                totalSteps={PLANNING_STEPS.length}
                currentStepTime={PLANNING_STEPS[currentStep - 1]?.time}
                isSaving={isSaving && !isCompleting}
            >
                <Button variant="ghost" size="sm" className="-mr-3" onClick={() => setShowExitDialog(true)} disabled={isCompleting}>
                    Exit
                </Button>
            </WizardProgress>

            <Suspense fallback={<PageLoading />}>
                <motion.div
                    key={currentStep}
                    initial={direction === 0 ? false : { opacity: 0, x: 12 * direction }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={SPRING_SHEET}
                    className="space-y-8"
                >
                    {StepComponent && <StepComponent />}
                </motion.div>
            </Suspense>

            {error && <p role="alert" className="diri-body text-status-danger-ink">{error}</p>}

            {failed && <UnsavedNotice onRetry={save} />}

            <WizardNavigation
                isLastStep={isLastStep}
                onBack={handleBack}
                onNext={handleNext}
                onSkip={currentStep === 2 || currentStep === 8 ? handleSkip : undefined}
                canGoBack={canGoBack}
                canGoNext={canGoNext}
                isSaving={isSaving}
                isCompleting={isCompleting}
                disabledHint={DISABLED_HINTS[currentStep]}
            />

            <ConfirmDialog
                open={showExitDialog}
                onOpenChange={setShowExitDialog}
                title="Exit planning?"
                description="Your progress is saved when you exit, so you can carry on later."
                confirmText="Exit"
                cancelText="Keep planning"
                onConfirm={handleExit}
            />
        </Page>
    );
}
