"use client";

import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { PageHeader } from "@/components/layout/page";
import { SignaturePad } from "@/components/ui/SignaturePad";

export function CommitmentStep() {
    const { signatureImage, setSignatureImage } = usePlanningStore();

    return (
        <>
            <PageHeader title="Do you mean it?" />
            <SignaturePad value={signatureImage} onChange={setSignatureImage} />
        </>
    );
}
