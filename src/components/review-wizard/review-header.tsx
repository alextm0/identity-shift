import type { ReactNode } from "react";
import { PageHeader } from "@/components/layout/page";
import { BackLink } from "@/components/ui/back-link";

/** The review has no navigation around it, so its title comes with the way back. */
export function ReviewHeader({ description }: { description: ReactNode }) {
    return (
        <div className="space-y-4">
            <BackLink href="/dashboard" label="Today" />
            <PageHeader title="Yearly review" description={description} />
        </div>
    );
}
