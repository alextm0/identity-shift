"use client";

import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { PageHeader } from "@/components/layout/page";
import { WizardTextarea } from "../wizard-textarea";

export function BrainDumpStep() {
    const { brainDump, setBrainDump } = usePlanningStore();

    return (
        <>
            <PageHeader title="Empty your head" description="Write down whatever is taking up space. No structure, no judgment." />
            <WizardTextarea
                id="brainDump"
                label="What’s on your mind?"
                helper="Five to ten lines is enough."
                value={brainDump}
                onChange={setBrainDump}
                placeholder="Worries, tasks, ideas, regrets"
                maxLength={5000}
                rows={12}
            />
        </>
    );
}
