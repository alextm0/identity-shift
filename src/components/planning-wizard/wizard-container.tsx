"use client";

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useShallow } from "zustand/react/shallow";
import { savePlanningProgressAction } from "@/actions/planning";
import { PageLoading } from "@/components/layout/page";
import { UnsavedNotice } from "@/components/layout/unsaved-notice";
import { Button } from "@/components/ui/button";
import { WizardFrame } from "@/components/wizard/wizard-frame";
import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { useKeepSaved } from "@/hooks/use-keep-saved";
import { usePlanningCompletion } from "@/hooks/use-planning-completion";
import { PLANNING_STEPS } from "@/lib/constants/planning";
import type { PlanningWithTypedFields } from "@/lib/types";
import { PlanningStatus, type PlanningFormData } from "@/lib/validators/planning";
import type { WheelPreset } from "@/lib/validators/yearly-review";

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

export function PlanningWizardContainer({ initialPlanning, defaultWheelPreset }: { initialPlanning: PlanningWithTypedFields; defaultWheelPreset?: WheelPreset }) {
    const router = useRouter();
    const id = initialPlanning.id;
    const initial = useRef(initialPlanning);
    const [isCompleting, setIsCompleting] = useState(false);
    const [needsGoal, setNeedsGoal] = useState(false);

    const { planningId, currentStep, isDirty, isSaving, goals, chosen, setStep, loadFromServer, markAsSaved } = usePlanningStore(useShallow(state => ({
        planningId: state.planningId,
        currentStep: state.currentStep,
        isDirty: state.isDirty,
        isSaving: state.isSaving,
        goals: state.goals.length,
        chosen: state.annualGoalIds.length,
        setStep: state.setStep,
        loadFromServer: state.loadFromServer,
        markAsSaved: state.markAsSaved,
    })));

    const { complete, error } = usePlanningCompletion(id);

    // Every visit starts from what the server has. Not after each save: that would change the text under the cursor.
    useEffect(() => {
        loadFromServer(initial.current, defaultWheelPreset);
    }, [loadFromServer, defaultWheelPreset]);

    // Every step is there before it is asked for, whichever way someone goes
    useEffect(() => {
        for (const load of Object.values(STEP_LOADERS)) void load();
    }, []);

    const getDraft = useCallback(() => {
        const draft = usePlanningStore.getState();
        return draft.planningId === id ? draft : null;
    }, [id]);
    const send = useCallback((changes: Partial<PlanningFormData>) => savePlanningProgressAction(id, changes), [id]);
    const { save, failed } = useKeepSaved({ getDraft, send, isDirty, isSaving, paused: isCompleting });

    const finish = async () => {
        if (chosen === 0) {
            setNeedsGoal(true);
            return;
        }
        setIsCompleting(true);
        // A save that is still on its way must not arrive after the finished plan
        await save();
        if (await complete()) {
            // The store still says draft, and an auto-save would write that over the finished plan
            usePlanningStore.setState({ status: PlanningStatus.COMPLETED });
            markAsSaved();
        } else {
            setIsCompleting(false);
        }
    };

    // Moves at once. The save goes on behind it, and says so when it fails
    const goTo = (next: number) => {
        setStep(next);
        void save();
    };

    const exit = async () => {
        // The message says what is wrong, and leaving would lose the last changes
        if (!(await save())) return;
        router.push("/dashboard");
    };

    const StepComponent = STEP_COMPONENTS[currentStep];

    // Until this plan is loaded, the store is empty or holds another one
    if (planningId !== id) return <PageLoading />;

    return (
        <WizardFrame
            label="Yearly plan"
            steps={PLANNING_STEPS}
            step={currentStep}
            onStep={goTo}
            doneLabel="Finish plan"
            onDone={finish}
            isFinishing={isCompleting}
            exit={{ title: "Exit planning?", description: "Your plan is saved, so you can carry on later.", onExit: exit }}
            notice={
                <>
                    {needsGoal && chosen === 0 && (
                        <div role="alert" className="flex items-center justify-between gap-4">
                            <p className="diri-body text-ink">Choose at least one goal first.</p>
                            <Button variant="outline" onClick={() => setStep(goals > 0 ? 5 : 4)}>{goals > 0 ? "Choose" : "Add a goal"}</Button>
                        </div>
                    )}
                    {error && <p role="alert" className="diri-body text-status-danger-ink">{error}</p>}
                    {failed && !isCompleting && <UnsavedNotice onRetry={save} />}
                </>
            }
        >
            <Suspense fallback={<PageLoading />}>{StepComponent && <StepComponent />}</Suspense>
        </WizardFrame>
    );
}
