"use client";

import { useState } from "react";
import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { PageHeader } from "@/components/layout/page";
import { AreaSelect, AreaTile } from "@/components/ui/area-tile";
import { EntryList } from "@/components/ui/entry-list";
import { areaLook } from "@/lib/life-areas";
import { cn } from "@/lib/utils";
import { dimensionsForPreset, type AnyLifeDimension } from "@/lib/validators/yearly-review";

export function GoalBacklogStep() {
    const { wheelPreset, goals, addGoal, removeGoal, updateGoal, updateGoalCategory, year } = usePlanningStore();
    const [area, setArea] = useState<AnyLifeDimension | undefined>();
    const dims = dimensionsForPreset(wheelPreset);

    return (
        <>
            <PageHeader title={`What do you want from ${year}?`} />

            {/* Pick a part of life, then say what you want in it */}
            <div role="group" aria-label="Part of life" className={cn("grid grid-cols-4 gap-2", dims.length === 10 ? "sm:grid-cols-5" : "sm:grid-cols-8")}>
                {dims.map((dim) => {
                    const { icon: Icon, short, label } = areaLook(dim);
                    const count = goals.filter((goal) => goal.category === dim).length;
                    const isOn = dim === area;
                    return (
                        <button
                            key={dim}
                            type="button"
                            aria-pressed={isOn}
                            aria-label={`${label}, ${count} ${count === 1 ? "goal" : "goals"}`}
                            onClick={() => setArea(isOn ? undefined : dim)}
                            className={cn(
                                "diri-focus relative flex min-h-18 flex-col items-center justify-center gap-1.5 rounded-2xl border transition-[background-color,border-color,scale] duration-140 ease-diri active:scale-95",
                                isOn ? "border-primary bg-primary/16 text-ink" : "border-border bg-surface-2 text-ink-secondary hover:bg-fill-hover"
                            )}
                        >
                            <Icon className={cn("size-5", (isOn || count > 0) && "text-link")} strokeWidth={1.75} aria-hidden />
                            <span className="diri-micro">{short}</span>
                            {count > 0 && (
                                <span className="diri-micro absolute top-1.5 right-1.5 flex size-4.5 items-center justify-center rounded-full bg-primary font-medium tabular-nums text-primary-foreground">
                                    {count}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            <EntryList
                noun="Goal"
                items={goals}
                placeholder={areaLook(area).example}
                maxLength={500}
                onAdd={(text) => addGoal(text, area)}
                onUpdate={(id, text) => updateGoal(id, { text })}
                onRemove={removeGoal}
                mark={(goal) => goal
                    ? <AreaSelect area={goal.category} preset={wheelPreset} label={`Part of life for: ${goal.text}`} onChange={(next) => updateGoalCategory(goal.id, next)} />
                    : <AreaTile area={area} className="size-11" />}
            />
        </>
    );
}
