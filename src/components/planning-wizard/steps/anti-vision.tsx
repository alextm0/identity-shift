"use client";

import { useId, useState } from "react";
import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { PageHeader } from "@/components/layout/page";
import { Collapse, DisclosureChevron } from "@/components/planning-view/disclosure";
import { Button } from "@/components/ui/button";
import { ItemListInput } from "../ui/item-list-input";
import { WizardTextarea } from "../wizard-textarea";

export function AntiVisionStep() {
    const {
        antiVision,
        antiGoals,
        setAntiVision,
        addAntiGoal,
        removeAntiGoal,
        updateAntiGoal,
        year,
    } = usePlanningStore();
    const [isStoryOpen, setIsStoryOpen] = useState(Boolean(antiVision));
    const storyId = useId();

    return (
        <>
            <PageHeader title="Anti-goals" description="Name what you will not do, and who you will not become." />
            <ItemListInput
                label={`In December ${year}, I refuse to be someone who`}
                items={antiGoals}
                onAdd={addAntiGoal}
                onRemove={removeAntiGoal}
                onUpdate={updateAntiGoal}
                placeholder="starts ten things and finishes none"
            />

            <div>
                <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setIsStoryOpen(!isStoryOpen)}
                    aria-expanded={isStoryOpen}
                    aria-controls={isStoryOpen ? storyId : undefined}
                    className="-ml-[var(--control-pad-x)]"
                >
                    Write the failure story
                    <DisclosureChevron open={isStoryOpen} />
                </Button>
                {/* The extra width leaves room for the focus ring, which Collapse would cut. */}
                <div className="-mx-1">
                    <Collapse id={storyId} open={isStoryOpen}>
                        <div className="px-1 pb-1 pt-3">
                            <WizardTextarea
                                id="antiVision"
                                label={`It’s December ${year}, and things went wrong because`}
                                optional
                                value={antiVision || ""}
                                onChange={setAntiVision}
                                maxLength={2000}
                                rows={6}
                            />
                        </div>
                    </Collapse>
                </div>
            </div>
        </>
    );
}
