import Link from "next/link";
import { PageHeader } from "@/components/layout/page";
import { IdentityCard } from "@/components/year/identity-card";
import { Button } from "@/components/ui/button";

export interface PlanStep {
    href: string;
    label: string;
}

interface PlanningHeaderProps {
    year: number;
    /** Only the plan being written now opens in the planning steps. */
    canEdit: boolean;
    futureIdentity?: string;
    /** What makes the plan work, while it is not done. */
    next: PlanStep | null;
}

export function PlanningHeader({ year, canEdit, futureIdentity, next }: PlanningHeaderProps) {
    return (
        <div className="flex flex-col gap-6">
            <PageHeader title={`Your ${year} plan`}>
                {canEdit && (
                    <Button asChild variant="outline">
                        <Link href="/dashboard/planning?edit=true">Edit plan</Link>
                    </Button>
                )}
                {next && <Button asChild><Link href={next.href}>{next.label}</Link></Button>}
            </PageHeader>
            {futureIdentity && <IdentityCard year={year} text={futureIdentity} />}
        </div>
    );
}
