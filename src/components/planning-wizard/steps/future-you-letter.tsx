"use client";

import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { PageHeader } from "@/components/layout/page";
import { WizardTextarea } from "../wizard-textarea";

export function FutureLetterStep() {
    const { futureYouLetter, setFutureYouLetter, year } = usePlanningStore();
    const question = `What will you tell yourself in December ${year}?`;

    return (
        <>
            <PageHeader title={question} />
            <WizardTextarea
                id="futureYouLetter"
                label={question}
                hideLabel
                value={futureYouLetter}
                onChange={setFutureYouLetter}
                placeholder="Dear me,"
                maxLength={5000}
                rows={14}
            />
        </>
    );
}
