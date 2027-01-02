"use client";

import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { PageHeader } from "@/components/layout/page";
import { AreaTile } from "@/components/ui/area-tile";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { WheelOfLife } from "@/components/ui/WheelOfLife";
import { areaLook } from "@/lib/life-areas";
import { cn } from "@/lib/utils";
import { dimensionsForPreset } from "@/lib/validators/yearly-review";
import { wheelScores } from "../ui/wheel-scores";

export function AnnualGoalsStep() {
    const wheelPreset = usePlanningStore((state) => state.wheelPreset);
    const goals = usePlanningStore((state) => state.goals);
    const annualGoalIds = usePlanningStore((state) => state.annualGoalIds);
    const targetWheelOfLife = usePlanningStore((state) => state.targetWheelOfLife);
    const wheelOfLife = usePlanningStore((state) => state.wheelOfLife);
    const toggleAnnualGoal = usePlanningStore((state) => state.toggleAnnualGoal);
    const setStep = usePlanningStore((state) => state.setStep);

    // Same order as the wheel, goals from another preset before uncategorized goals so none are hidden
    const dims = dimensionsForPreset(wheelPreset);
    const dimSet = new Set<string>(dims);
    const sortedGoals = [
        ...dims.flatMap((dim) => goals.filter((g) => g.category === dim)),
        ...goals.filter((g) => g.category && !dimSet.has(g.category)),
        ...goals.filter((g) => !g.category),
    ];
    const hasTargets = Object.keys(targetWheelOfLife).length > 0;
    const { current, target } = wheelScores(wheelOfLife, targetWheelOfLife, wheelPreset);

    return (
        <>
            <PageHeader title="Which ones matter most?" />

            {goals.length === 0 ? (
                <Button size="lg" variant="outline" onClick={() => setStep(4)}>Add a goal</Button>
            ) : (
                <ul aria-label="Your goals" className="space-y-2">
                    {sortedGoals.map((goal) => {
                        const isChosen = annualGoalIds.includes(goal.id);
                        return (
                            <li key={goal.id}>
                                <label
                                    className={cn(
                                        "flex min-h-15 cursor-pointer items-center gap-3 rounded-2xl border p-2 pr-4 transition-[background-color,border-color,scale] duration-140 ease-diri active:scale-[0.99]",
                                        isChosen ? "border-primary bg-primary/16" : "border-border bg-surface-2 hover:bg-fill-hover"
                                    )}
                                >
                                    <AreaTile area={goal.category} className="size-11" />
                                    <span className="diri-body min-w-0 flex-1 wrap-break-word text-ink">
                                        {goal.text}
                                        {goal.category && <span className="sr-only">, {areaLook(goal.category).label}</span>}
                                    </span>
                                    <Checkbox checked={isChosen} onCheckedChange={() => toggleAnnualGoal(goal.id)} />
                                </label>
                            </li>
                        );
                    })}
                </ul>
            )}

            {hasTargets && (
                <section aria-labelledby="targets-title" className="space-y-4">
                    <h2 id="targets-title" className="diri-title text-ink">Your targets</h2>
                    <WheelOfLife values={current} targetValues={target} useDimensionLabels />
                </section>
            )}
        </>
    );
}
