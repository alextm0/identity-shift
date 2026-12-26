"use client";

import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { PageHeader } from "@/components/layout/page";
import { WizardTextarea } from "../wizard-textarea";

export function BrainDumpStep() {
    const { brainDump, setBrainDump } = usePlanningStore();

    return (
        <>
            <PageHeader title="What’s on your mind?" />
            <WizardTextarea
                id="brainDump"
                label="What’s on your mind?"
                hideLabel
                value={brainDump}
                onChange={setBrainDump}
                placeholder="Worries, tasks, ideas, regrets"
                maxLength={5000}
                rows={12}
            />
        </>
    );
}
