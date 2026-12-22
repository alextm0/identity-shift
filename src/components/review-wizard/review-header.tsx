import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";

/** The review has no navigation around it, so its title comes with the way back. */
export function ReviewHeader({ description }: { description: ReactNode }) {
    return (
        <div className="space-y-4">
            <Button asChild variant="ghost" className="-ml-[var(--control-pad-x)]">
                <Link href="/dashboard">
                    <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
                    Today
                </Link>
            </Button>
            <PageHeader title="Yearly review" description={description} />
        </div>
    );
}
