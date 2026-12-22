"use client";

import { useMemo } from "react";
import { Page } from "@/components/layout/page";
import { PlanningAnnualGoals } from "@/components/planning-view/planning-annual-goals";
import { PlanningEmptyState } from "@/components/planning-view/planning-empty-state";
import { PlanningHeader } from "@/components/planning-view/planning-header";
import { PlanningSidebar } from "@/components/planning-view/planning-sidebar";
import { PlanningSummarySections } from "@/components/planning-view/planning-summary-sections";
import type { PlanningWithTypedFields } from "@/lib/types";
import type { SimplifiedGoal } from "@/lib/validators";
import { LIFE_DIMENSIONS } from "@/lib/validators/yearly-review";

const isAnnual = (goal: SimplifiedGoal, annualGoalIds: string[]) =>
    annualGoalIds.includes(goal.id) || (goal as SimplifiedGoal & { isAnnualGoal?: boolean }).isAnnualGoal === true;

export function PlanningView({ planning }: { planning: PlanningWithTypedFields }) {
    const { annualGoals, backlogGoals } = useMemo(() => {
        const goals: SimplifiedGoal[] = (planning.goals as SimplifiedGoal[] | undefined) || planning.activeGoals || [];
        const annualGoalIds: string[] = (planning.annualGoalIds as string[] | undefined) || [];
        const detailed = planning.annualGoals || [];
        return {
            // Only the detailed goals have a definition of done, so they come first.
            annualGoals: detailed.length > 0 ? detailed : goals.filter((g) => isAnnual(g, annualGoalIds)),
            backlogGoals: goals.filter((g) => !isAnnual(g, annualGoalIds)),
        };
    }, [planning.goals, planning.activeGoals, planning.annualGoalIds, planning.annualGoals]);

    const { currentWheel, targetWheel } = useMemo(() => {
        const current: Record<string, number> = {};
        const target: Record<string, number> = {};
        for (const dim of LIFE_DIMENSIONS) {
            current[dim] = planning.wheelOfLife?.[dim] || 5;
            target[dim] = planning.targetWheelOfLife?.[dim] || current[dim];
        }
        return { currentWheel: current, targetWheel: target };
    }, [planning.wheelOfLife, planning.targetWheelOfLife]);

    const futureIdentity = planning.futureIdentity || undefined;

    if (!futureIdentity && annualGoals.length === 0) {
        return (
            <Page>
                <PlanningEmptyState year={planning.year} />
            </Page>
        );
    }

    return (
        <Page width="wide">
            <PlanningHeader year={planning.year} futureIdentity={futureIdentity} />
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-10">
                <div className="space-y-8">
                    {annualGoals.length > 0 && <PlanningAnnualGoals goals={annualGoals} planningId={planning.id} />}
                    <PlanningSummarySections
                        backlogGoals={backlogGoals}
                        antiVision={planning.antiVision || undefined}
                        antiGoals={planning.antiGoals || []}
                        futureYouLetter={planning.futureYouLetter || undefined}
                        brainDump={planning.brainDump || undefined}
                    />
                </div>
                <PlanningSidebar
                    currentWheel={currentWheel}
                    targetWheel={targetWheel}
                    commitmentStatement={planning.commitmentStatement || undefined}
                    signatureImage={planning.signatureImage || undefined}
                    signedAt={planning.signedAt ? new Date(planning.signedAt) : undefined}
                />
            </div>
        </Page>
    );
}
