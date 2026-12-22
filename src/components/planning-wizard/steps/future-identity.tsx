"use client";

import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { PageHeader } from "@/components/layout/page";
import { WizardTextarea } from "../wizard-textarea";

export function FutureIdentityStep() {
    const { futureIdentity, setFutureIdentity, year } = usePlanningStore();

    return (
        <>
            <PageHeader title="Future identity" description="Describe what you do, not what you achieve." />
            <WizardTextarea
                id="futureIdentity"
                label={`In December ${year}, I’m the kind of person who`}
                value={futureIdentity}
                onChange={setFutureIdentity}
                placeholder="keeps small promises daily"
                maxLength={1000}
                rows={5}
            />
        </>
    );
}
