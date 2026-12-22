"use client";

import { useMemo } from "react";
import { WheelOfLife } from "@/components/ui/WheelOfLife";
import { useReviewStore } from "@/hooks/stores/use-review-store";
import { prepareWheelValues } from "@/lib/utils/dimension-analysis";

export function StepWheelRating() {
    const { wheelRatings, setWheelRating } = useReviewStore();
    const wheelValues = useMemo(() => prepareWheelValues(wheelRatings), [wheelRatings]);

    return (
        <div className="mx-auto max-w-lg">
            <WheelOfLife
                values={wheelValues}
                onChange={setWheelRating}
                showWeakStrong={false}
                interactive={true}
                useDimensionLabels={true}
            />
        </div>
    );
}
