"use client";

import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { PageHeader } from "@/components/layout/page";
import { WheelOfLife } from "@/components/ui/WheelOfLife";
import { WheelLegend } from "../ui/wheel-legend";
import { wheelScores } from "../ui/wheel-scores";

export function WheelVisionStep() {
    const { wheelOfLife, targetWheelOfLife, updateTargetDimension, year } = usePlanningStore();
    const { current, target } = wheelScores(wheelOfLife, targetWheelOfLife);

    return (
        <>
            <PageHeader title="Wheel of life" description={`Set a realistic target for each area by the end of ${year}.`} />
            <div className="space-y-4">
                <WheelLegend />
                <WheelOfLife
                    values={current}
                    targetValues={target}
                    interactive
                    onChange={updateTargetDimension}
                    useDimensionLabels
                />
            </div>
        </>
    );
}
