import Link from "next/link";
import { PageHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";

export function PlanningEmptyState({ year }: { year: number }) {
    return (
        <>
            <PageHeader title="Yearly plan" description={`Nothing is planned for ${year} yet.`} />
            <Button asChild size="lg">
                <Link href="/dashboard/planning">Start the plan</Link>
            </Button>
        </>
    );
}
