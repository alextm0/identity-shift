"use client";

import { useState } from "react";
import { Check, Flag, Heart } from "lucide-react";
import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { PageHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { AreaTile } from "@/components/ui/area-tile";
import { areaLook } from "@/lib/life-areas";
import { cn } from "@/lib/utils";
import { WizardTextarea } from "../wizard-textarea";

export function GoalDetailsStep() {
    const { annualGoals, updateAnnualGoalDetails, setStep } = usePlanningStore();
    const [picked, setPicked] = useState<string | null>(null);
    const goal = annualGoals.find((g) => g.id === picked) ?? annualGoals[0];

    return (
        <>
            <PageHeader title="What does done look like?" />

            {!goal ? (
                <Button size="lg" variant="outline" onClick={() => setStep(5)}>Choose a goal</Button>
            ) : (
                <>
                    {annualGoals.length > 1 && (
                        <div role="group" aria-label="Goals" className="flex flex-wrap gap-2">
                            {annualGoals.map((g) => {
                                const isDone = Boolean(g.definitionOfDone?.trim());
                                return (
                                    <button
                                        key={g.id}
                                        type="button"
                                        aria-pressed={g.id === goal.id}
                                        aria-label={`${g.text}${isDone ? ", written" : ""}`}
                                        onClick={() => setPicked(g.id)}
                                        className={cn(
                                            "diri-focus relative rounded-2xl border-2 p-1 transition-[border-color,opacity,scale] duration-140 active:scale-95",
                                            g.id === goal.id ? "border-primary" : "border-transparent opacity-70 hover:opacity-100"
                                        )}
                                    >
                                        <AreaTile area={g.category} className="size-11" />
                                        {isDone && (
                                            <span aria-hidden className="absolute -top-0.5 -right-0.5 flex size-4.5 items-center justify-center rounded-full bg-status-active text-status-active-fg">
                                                <Check className="size-3" strokeWidth={3} />
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    <section aria-labelledby="goal-title" className="flex flex-col gap-6">
                        <div className="flex items-center gap-4 rounded-2xl border border-border bg-surface-2 bg-linear-135 from-primary/24 to-primary/6 p-4">
                            <AreaTile area={goal.category} className="size-12 bg-primary text-primary-foreground" />
                            <div className="min-w-0">
                                <h2 id="goal-title" className="diri-title text-pretty wrap-break-word text-ink">{goal.text}</h2>
                                {goal.category && <p className="diri-caption text-ink-secondary">{areaLook(goal.category).label}</p>}
                            </div>
                        </div>
                        <WizardTextarea
                            key={`done-${goal.id}`}
                            id="definitionOfDone"
                            label={<span className="flex items-center gap-2"><Flag className="size-4.5 shrink-0 text-status-active-ink" strokeWidth={2} aria-hidden />I’ll know I made it when…</span>}
                            value={goal.definitionOfDone || ""}
                            onChange={(definitionOfDone) => updateAnnualGoalDetails(goal.id, { definitionOfDone })}
                            maxLength={1000}
                            rows={3}
                        />
                        <WizardTextarea
                            key={`why-${goal.id}`}
                            id="whyMatters"
                            label={<span className="flex items-center gap-2"><Heart className="size-4.5 shrink-0 text-link" strokeWidth={2} aria-hidden />I want it because…</span>}
                            value={goal.whyMatters || ""}
                            onChange={(whyMatters) => updateAnnualGoalDetails(goal.id, { whyMatters })}
                            maxLength={1000}
                            rows={3}
                        />
                    </section>
                </>
            )}
        </>
    );
}
