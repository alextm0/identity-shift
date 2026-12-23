"use client";

import { useMemo } from "react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MAX_DETAILS_LENGTH } from "@/lib/constants/review";
import { WheelOfLife } from "@/components/ui/WheelOfLife";
import { useReviewStore } from "@/hooks/stores/use-review-store";
import { prepareWheelValues } from "@/lib/utils/dimension-analysis";
import { WinList } from "./win-list";

interface StepYearSnapshotProps {
    year: number;
}

export function StepYearSnapshot({ year }: StepYearSnapshotProps) {
    const { wheelRatings, wins, otherDetails, setOtherDetails } = useReviewStore();
    const wheelValues = useMemo(() => prepareWheelValues(wheelRatings), [wheelRatings]);
    const nonEmptyWins = useMemo(() => wins.filter(w => w && w.trim()), [wins]);

    return (
        <div className="space-y-8">
            <section aria-labelledby="snapshot-wheel" className="space-y-3">
                <h2 id="snapshot-wheel" className="diri-title text-ink">Wheel of life</h2>
                <div className="diri-surface-2 rounded-2xl">
                    <div className="mx-auto max-w-lg p-2">
                        <WheelOfLife
                            values={wheelValues}
                            showWeakStrong={false}
                            useDimensionLabels={true}
                        />
                    </div>
                </div>
            </section>

            {nonEmptyWins.length > 0 && (
                <section aria-labelledby="snapshot-wins" className="space-y-3">
                    <h2 id="snapshot-wins" className="diri-title text-ink">Wins</h2>
                    <WinList wins={nonEmptyWins} />
                </section>
            )}

            <div className="space-y-3">
                <Label htmlFor="other-details" className="diri-title block">
                    Anything else you want to remember from {year}?{" "}
                    <span className="diri-body font-normal text-ink-muted">Optional</span>
                </Label>
                <Textarea
                    id="other-details"
                    value={otherDetails}
                    onChange={(e) => setOtherDetails(e.target.value)}
                    placeholder="Reflections, context, or notes for your future self..."
                    maxLength={MAX_DETAILS_LENGTH}
                    className="min-h-32"
                />
            </div>
        </div>
    );
}
