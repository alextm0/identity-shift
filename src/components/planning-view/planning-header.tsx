import Link from "next/link";
import { PageHeader } from "@/components/layout/page";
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
        <div className="space-y-6">
            <PageHeader title="Yearly plan" description={year}>
                {canEdit && (
                    <Button asChild variant="outline">
                        <Link href="/dashboard/planning?edit=true">Edit plan</Link>
                    </Button>
                )}
                {next && <Button asChild><Link href={next.href}>{next.label}</Link></Button>}
            </PageHeader>
            {futureIdentity && (
                <section aria-labelledby="identity-title" className="max-w-2xl">
                    <h2 id="identity-title" className="diri-body text-ink-secondary">In December {year}, I’m the kind of person who…</h2>
                    <p className="diri-title mt-1 text-pretty text-ink">{futureIdentity}</p>
                </section>
            )}
        </div>
    );
}
