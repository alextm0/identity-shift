"use client";

import { useMemo } from "react";
import { Page } from "@/components/layout/page";
import { PlanningAnnualGoals } from "@/components/planning-view/planning-annual-goals";
import { PlanningEmptyState } from "@/components/planning-view/planning-empty-state";
import { PlanningHeader, type PlanStep } from "@/components/planning-view/planning-header";
import { PlanningSidebar } from "@/components/planning-view/planning-sidebar";
import { PlanningSummarySections } from "@/components/planning-view/planning-summary-sections";
import type { PlanningWithTypedFields } from "@/lib/types";
import type { SimplifiedGoal } from "@/lib/validators";
import { yearGoals } from "@/use-cases/year";
import { LIFE_DIMENSIONS } from "@/lib/validators/yearly-review";

export function PlanningView({ planning, canEdit, next }: { planning: PlanningWithTypedFields; canEdit: boolean; next: PlanStep | null }) {
    const { annualGoals, backlogGoals } = useMemo(() => {
        const goals: SimplifiedGoal[] = (planning.goals as SimplifiedGoal[] | undefined) || planning.activeGoals || [];
        const annual = yearGoals(planning);
        const chosen = new Set([...annual.map((g) => g.id), ...(planning.annualGoalIds ?? [])]);
        return { annualGoals: annual, backlogGoals: goals.filter((g) => !chosen.has(g.id)) };
    }, [planning]);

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
            <PlanningHeader canEdit={canEdit} next={next} year={planning.year} futureIdentity={futureIdentity} />
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-10">
                <div className="flex flex-col gap-8">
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
