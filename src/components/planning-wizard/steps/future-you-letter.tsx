"use client";

import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { PageHeader } from "@/components/layout/page";
import { WizardTextarea } from "../wizard-textarea";

export function FutureLetterStep() {
    const { futureYouLetter, setFutureYouLetter, year } = usePlanningStore();

    return (
        <>
            <PageHeader title="Letter to future you" description={`Write to the person you will be in December ${year}.`} />
            <WizardTextarea
                id="futureYouLetter"
                label="Your letter"
                optional
                value={futureYouLetter}
                onChange={setFutureYouLetter}
                placeholder="Dear future me,"
                maxLength={5000}
                rows={14}
            />
        </>
    );
}
