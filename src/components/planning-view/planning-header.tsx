import Link from "next/link";
import { PageHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";

interface PlanningHeaderProps {
    year: number;
    futureIdentity?: string;
}

export function PlanningHeader({ year, futureIdentity }: PlanningHeaderProps) {
    return (
        <div className="space-y-6">
            <PageHeader title="Yearly plan" description={year}>
                <Button asChild variant="outline">
                    <Link href="/dashboard/planning?edit=true">Edit plan</Link>
                </Button>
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
