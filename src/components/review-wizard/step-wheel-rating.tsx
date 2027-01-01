"use client";

import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { WheelOfLife } from "@/components/ui/WheelOfLife";
import { Segmented } from "@/components/ui/segmented";
import { Input } from "@/components/ui/input";
import { useReviewStore } from "@/hooks/stores/use-review-store";
import { prepareWheelValues } from "@/lib/utils/dimension-analysis";
import { DIMENSION_LABELS, LIFE_DIMENSIONS, SPARK_DIMENSIONS, type AnyLifeDimension } from "@/lib/validators/yearly-review";
import { cn } from "@/lib/utils";

type WheelPreset = "classic" | "spark";

function detectPreset(ratings: Record<string, number>): WheelPreset {
    const sparkOnly = ["body", "mind", "soul", "mission", "joy"];
    return sparkOnly.some((k) => k in ratings) ? "spark" : "classic";
}

export function StepWheelRating() {
    const { wheelRatings, wheelWins, wheelGaps, setWheelRating, setWheelWin, setWheelGap } = useReviewStore();
    const [preset, setPreset] = useState<WheelPreset>(() => detectPreset(wheelRatings));
    const [openArea, setOpenArea] = useState<AnyLifeDimension | null>(null);

    const dimensions = preset === "spark" ? SPARK_DIMENSIONS : LIFE_DIMENSIONS;
    const wheelValues = useMemo(() => prepareWheelValues(wheelRatings, preset), [wheelRatings, preset]);

    return (
        <div className="mx-auto max-w-lg space-y-6">
            <div className="flex items-center justify-between gap-3">
                <span id="wheel-preset-label" className="diri-caption text-ink-secondary">Areas</span>
                <Segmented
                    labelledBy="wheel-preset-label"
                    value={preset}
                    onChange={setPreset}
                    options={[
                        { value: "classic", label: "Classic (8)" },
                        { value: "spark", label: "Spark (10)" },
                    ]}
                />
            </div>

            <WheelOfLife
                values={wheelValues}
                onChange={setWheelRating}
                highlightedArea={openArea}
                showWeakStrong={false}
                interactive={true}
                useDimensionLabels={true}
            />

            <div className="space-y-2">
                <p className="diri-caption text-ink-muted">Optional — tap an area to note a win or one thing you would change.</p>
                <ul className="diri-surface-2 divide-y divide-border overflow-hidden rounded-2xl">
                    {dimensions.map((dim) => {
                        const isOpen = openArea === dim;
                        const win = wheelWins[dim] ?? "";
                        const gap = wheelGaps[dim] ?? "";
                        const hasNotes = Boolean(win.trim() || gap.trim());
                        return (
                            <li key={dim}>
                                <button
                                    type="button"
                                    aria-expanded={isOpen}
                                    onClick={() => setOpenArea(isOpen ? null : dim)}
                                    className="diri-focus flex min-h-11 w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors duration-140 hover:bg-fill-hover"
                                >
                                    <span className="diri-body text-ink">{DIMENSION_LABELS[dim]}</span>
                                    <span className="flex items-center gap-2.5">
                                        {hasNotes && <span className="size-1.5 rounded-full bg-primary" aria-label="Has notes" />}
                                        <span className="diri-caption tabular-nums text-ink-secondary">{wheelValues[dim]}/10</span>
                                        <ChevronDown className={cn("size-4 text-ink-muted transition-transform duration-180", isOpen && "rotate-180")} aria-hidden />
                                    </span>
                                </button>
                                {isOpen && (
                                    <div className="space-y-3 border-t border-border bg-surface-1/50 px-4 py-3.5">
                                        <div className="space-y-1">
                                            <label htmlFor={`win-${dim}`} className="diri-caption block text-ink-secondary">
                                                One small win you’re proud of
                                            </label>
                                            <Input
                                                id={`win-${dim}`}
                                                value={win}
                                                onChange={(e) => setWheelWin(dim, e.target.value)}
                                                placeholder="What went well here?"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor={`gap-${dim}`} className="diri-caption block text-ink-secondary">
                                                If you could change one thing
                                            </label>
                                            <Input
                                                id={`gap-${dim}`}
                                                value={gap}
                                                onChange={(e) => setWheelGap(dim, e.target.value)}
                                                placeholder="What would move the needle most?"
                                            />
                                        </div>
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            </div>
        </div>
    );
}
