"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { PageHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { DIMENSION_LABELS } from "@/lib/validators/yearly-review";
import { WizardTextarea } from "../wizard-textarea";

export function GoalDetailsStep() {
    const { annualGoals = [], updateAnnualGoalDetails } = usePlanningStore();
    const [currentGoalIndex, setCurrentGoalIndex] = useState(0);
    const goal = annualGoals[currentGoalIndex];

    return (
        <>
            <PageHeader title="Goal details" description="Decide now how you will know that a goal is reached." />

            {!goal ? (
                <p className="diri-body text-ink-secondary">No goals selected. Go back one step to choose some.</p>
            ) : (
                <section aria-labelledby="goal-title" className="space-y-6">
                    <div className="space-y-1">
                        {annualGoals.length > 1 && (
                            <div className="flex items-center justify-between gap-4">
                                <p className="diri-caption tabular-nums text-ink-secondary">
                                    Goal {currentGoalIndex + 1} of {annualGoals.length}
                                </p>
                                <div className="-mr-3 flex">
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        aria-label="Previous goal"
                                        disabled={currentGoalIndex === 0}
                                        onClick={() => setCurrentGoalIndex(currentGoalIndex - 1)}
                                    >
                                        <ChevronLeft className="size-4" strokeWidth={1.75} />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        aria-label="Next goal"
                                        disabled={currentGoalIndex === annualGoals.length - 1}
                                        onClick={() => setCurrentGoalIndex(currentGoalIndex + 1)}
                                    >
                                        <ChevronRight className="size-4" strokeWidth={1.75} />
                                    </Button>
                                </div>
                            </div>
                        )}
                        <h2 id="goal-title" className="diri-title text-pretty text-ink wrap-break-word">{goal.text}</h2>
                        {goal.category && (
                            <p className="diri-caption text-ink-secondary">{DIMENSION_LABELS[goal.category]}</p>
                        )}
                    </div>

                    <WizardTextarea
                        key={`done-${goal.id}`}
                        id="definitionOfDone"
                        label="Definition of done"
                        helper="A result you can answer with yes or no on December 31."
                        value={goal.definitionOfDone || ""}
                        onChange={(definitionOfDone) => updateAnnualGoalDetails(goal.id, { definitionOfDone })}
                        placeholder="I have…"
                        maxLength={1000}
                        rows={5}
                    />
                    <WizardTextarea
                        key={`why-${goal.id}`}
                        id="whyMatters"
                        label="Why it matters"
                        optional
                        value={goal.whyMatters || ""}
                        onChange={(whyMatters) => updateAnnualGoalDetails(goal.id, { whyMatters })}
                        maxLength={1000}
                        rows={3}
                    />
                </section>
            )}
        </>
    );
}
