"use client";

import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { PageHeader } from "@/components/layout/page";
import { LIFE_DIMENSIONS, DIMENSION_LABELS, type LifeDimension } from "@/lib/validators/yearly-review";
import { ItemListInput } from "../ui/item-list-input";

export function GoalBacklogStep() {
    const { goals, addGoal, removeGoal, updateGoal, updateGoalCategory, year } = usePlanningStore();

    return (
        <>
            <PageHeader
                title="Goal backlog"
                description={`List everything you might want from ${year}. Rough wording is fine, you choose in the next step.`}
            />
            <ItemListInput
                label="Add a goal"
                items={goals}
                onAdd={addGoal}
                onRemove={removeGoal}
                onUpdate={(id, text) => updateGoal(id, { text })}
                placeholder="Become a runner"
                renderRightAction={(goal) => (
                    <select
                        aria-label={`Area of life for: ${goal.text}`}
                        value={goal.category ?? ""}
                        onChange={(e) => updateGoalCategory(goal.id, e.target.value === "" ? undefined : e.target.value as LifeDimension)}
                        className="diri-field h-[var(--control-h)] w-full rounded-lg border-transparent bg-transparent px-2 text-ink-secondary"
                    >
                        <option value="" className="bg-surface-3 text-ink">No category</option>
                        {LIFE_DIMENSIONS.map((dim) => (
                            <option key={dim} value={dim} className="bg-surface-3 text-ink">
                                {DIMENSION_LABELS[dim]}
                            </option>
                        ))}
                    </select>
                )}
            />
        </>
    );
}
