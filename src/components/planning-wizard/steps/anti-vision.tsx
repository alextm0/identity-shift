"use client";

import { Ban } from "lucide-react";
import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { PageHeader } from "@/components/layout/page";
import { EntryList, EntryMark } from "@/components/ui/entry-list";
import { WizardTextarea } from "../wizard-textarea";

export function AntiVisionStep() {
    const { antiVision, antiGoals, setAntiVision, addAntiGoal, removeAntiGoal, updateAntiGoal, year } = usePlanningStore();

    return (
        <>
            <PageHeader title="Who do you refuse to become?" description={`If nothing changes, this is you in December ${year}.`} />
            <EntryList
                noun="Anti-goal"
                items={antiGoals}
                placeholder="Someone who quit again"
                maxLength={500}
                onAdd={addAntiGoal}
                onUpdate={updateAntiGoal}
                onRemove={removeAntiGoal}
                mark={() => <EntryMark className="bg-status-danger/16 text-status-danger-ink"><Ban strokeWidth={1.75} /></EntryMark>}
            />
            <WizardTextarea
                id="antiVision"
                label={`It’s December ${year} and you failed. What went wrong?`}
                value={antiVision || ""}
                onChange={setAntiVision}
                maxLength={2000}
                rows={6}
            />
        </>
    );
}
