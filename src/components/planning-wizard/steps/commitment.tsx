"use client";

import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { PageHeader } from "@/components/layout/page";
import { SignaturePad } from "@/components/ui/SignaturePad";

export function CommitmentStep() {
    const { signatureImage, setSignatureImage, year } = usePlanningStore();

    return (
        <>
            <PageHeader title="Commitment" description={`Sign your plan for ${year}.`} />
            <SignaturePad value={signatureImage} onChange={setSignatureImage} />
        </>
    );
}
