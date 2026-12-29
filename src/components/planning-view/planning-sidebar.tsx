"use client";

import { format } from "date-fns";
import { Maximize2 } from "lucide-react";
import { SignatureImage } from "@/components/ui/signature-image";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { WheelOfLife } from "@/components/ui/WheelOfLife";

interface PlanningSidebarProps {
    currentWheel: Record<string, number>;
    targetWheel: Record<string, number>;
    commitmentStatement?: string;
    signatureImage?: string;
    signedAt?: Date | null;
}

export function PlanningSidebar({
    currentWheel,
    targetWheel,
    commitmentStatement,
    signatureImage,
    signedAt
}: PlanningSidebarProps) {
    const wheel = <WheelOfLife values={currentWheel} targetValues={targetWheel} useDimensionLabels />;

    return (
        <div className="flex flex-col gap-8">
            <section aria-labelledby="plan-wheel-title" className="flex flex-col gap-3">
                <div className="flex min-h-6 items-center justify-between gap-4">
                    <h2 id="plan-wheel-title" className="diri-title text-ink">Wheel of life</h2>
                    {/* Below lg the wheel already has the full width. */}
                    <Dialog>
                        <DialogTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="max-lg:hidden"
                                aria-label="View wheel of life in fullscreen"
                            >
                                <Maximize2 className="size-4" strokeWidth={1.75} aria-hidden />
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl" aria-describedby={undefined}>
                            <DialogHeader>
                                <DialogTitle>Wheel of life</DialogTitle>
                            </DialogHeader>
                            {wheel}
                        </DialogContent>
                    </Dialog>
                </div>
                <div className="diri-surface-2 rounded-2xl p-2">{wheel}</div>
            </section>

            {(commitmentStatement || signatureImage || signedAt) && (
                <section aria-labelledby="commitment-title" className="flex flex-col gap-3">
                    <h2 id="commitment-title" className="diri-title text-ink">Commitment</h2>
                    <div className="diri-surface-2 flex flex-col gap-4 rounded-2xl p-4">
                        {commitmentStatement && <p className="diri-body text-pretty text-ink">{commitmentStatement}</p>}
                        {signatureImage && <SignatureImage src={signatureImage} className="h-20 w-full" />}
                        {signedAt && (
                            <p className="diri-caption border-t border-border pt-3 text-ink-secondary">
                                Signed {format(signedAt, "MMMM d, yyyy")}
                            </p>
                        )}
                    </div>
                </section>
            )}
        </div>
    );
}
