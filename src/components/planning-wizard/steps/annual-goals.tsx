"use client";

import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { PageHeader } from "@/components/layout/page";
import { FluidHoverItem, FluidHoverList } from "@/components/motion/fluid-hover-list";
import { Checkbox } from "@/components/ui/checkbox";
import { WheelOfLife } from "@/components/ui/WheelOfLife";
import { DIMENSION_LABELS, LIFE_DIMENSIONS } from "@/lib/validators/yearly-review";
import { WheelLegend } from "../ui/wheel-legend";
import { wheelScores } from "../ui/wheel-scores";

export function AnnualGoalsStep() {
    const goals = usePlanningStore((state) => state.goals);
    const annualGoalIds = usePlanningStore((state) => state.annualGoalIds);
    const targetWheelOfLife = usePlanningStore((state) => state.targetWheelOfLife);
    const wheelOfLife = usePlanningStore((state) => state.wheelOfLife);
    const toggleAnnualGoal = usePlanningStore((state) => state.toggleAnnualGoal);
    const year = usePlanningStore((state) => state.year);

    // Same order as the wheel, goals without a category last
    const sortedGoals = [
        ...LIFE_DIMENSIONS.flatMap((dim) => goals.filter((g) => g.category === dim)),
        ...goals.filter((g) => !g.category),
    ];
    const hasTargets = Object.keys(targetWheelOfLife).length > 0;
    const { current, target } = wheelScores(wheelOfLife, targetWheelOfLife);

    return (
        <>
            <PageHeader
                title="Annual goals"
                description={`Choose the ones ${year} is about. The rest stay in the backlog.`}
            />

            {goals.length === 0 ? (
                <p className="diri-body text-ink-secondary">No goals yet. Go back one step to add some.</p>
            ) : (
                <section aria-labelledby="choose-title" className="space-y-3">
                    <div className="flex items-baseline justify-between gap-4">
                        <h2 id="choose-title" className="diri-title text-ink">Your goals</h2>
                        <p className="diri-caption tabular-nums text-ink-secondary">{annualGoalIds.length} selected</p>
                    </div>
                    <FluidHoverList pillRadius={8} className="diri-surface-2 rounded-2xl p-1.5">
                        <ul>
                            {sortedGoals.map((goal) => (
                                <li key={goal.id}>
                                    <FluidHoverItem
                                        as="label"
                                        className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg px-2.5 py-[11px]"
                                    >
                                        <Checkbox
                                            className="mt-[3px]"
                                            checked={annualGoalIds.includes(goal.id)}
                                            onCheckedChange={() => toggleAnnualGoal(goal.id)}
                                        />
                                        <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:justify-between sm:gap-4">
                                            <span className="diri-body block text-ink wrap-break-word">{goal.text}</span>
                                            {goal.category && (
                                                <span className="diri-caption block shrink-0 text-ink-secondary">
                                                    {DIMENSION_LABELS[goal.category]}
                                                </span>
                                            )}
                                        </span>
                                    </FluidHoverItem>
                                </li>
                            ))}
                        </ul>
                    </FluidHoverList>
                </section>
            )}

            {hasTargets && (
                <section aria-labelledby="targets-title" className="space-y-4">
                    <h2 id="targets-title" className="diri-title text-ink">Your targets</h2>
                    <WheelLegend />
                    <WheelOfLife values={current} targetValues={target} useDimensionLabels />
                </section>
            )}
        </>
    );
}
