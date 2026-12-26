"use client";

import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { PageHeader } from "@/components/layout/page";
import { WheelOfLife } from "@/components/ui/WheelOfLife";
import { wheelScores } from "../ui/wheel-scores";

export function WheelVisionStep() {
    const { wheelOfLife, targetWheelOfLife, updateTargetDimension, year } = usePlanningStore();
    const { current, target } = wheelScores(wheelOfLife, targetWheelOfLife);

    return (
        <>
            <PageHeader title={`Where do you want to be by December ${year}?`} />
            <WheelOfLife values={current} targetValues={target} interactive onChange={updateTargetDimension} useDimensionLabels />
        </>
    );
}
