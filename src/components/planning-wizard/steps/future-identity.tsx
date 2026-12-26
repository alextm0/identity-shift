"use client";

import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { PageHeader } from "@/components/layout/page";
import { WizardTextarea } from "../wizard-textarea";

export function FutureIdentityStep() {
    const { futureIdentity, setFutureIdentity, year } = usePlanningStore();

    return (
        <>
            <PageHeader title="Who do you want to be?" />
            <WizardTextarea
                id="futureIdentity"
                label={`In December ${year}, I’m the kind of person who…`}
                value={futureIdentity}
                onChange={setFutureIdentity}
                placeholder="keeps small promises"
                maxLength={1000}
                rows={5}
            />
        </>
    );
}
