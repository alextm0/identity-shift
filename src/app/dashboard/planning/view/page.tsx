import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { verifySession } from "@/lib/auth/server";
import { getOrCreatePlanning, getPlanningByUserIdAndYear } from "@/data-access/planning";
import { appNow, getCurrentReviewAndPlanningYears } from "@/lib/date-utils";
import { getUserTimeZone } from "@/lib/user-time-zone";
import { PlanningView } from "@/components/planning-view/planning-view";

export const metadata: Metadata = { title: "Yearly plan" };

export default async function PlanningViewPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
    const session = await verifySession();
    const userId = session.user.id;

    const { planningYear } = getCurrentReviewAndPlanningYears(appNow(await getUserTimeZone()));
    const year = Number((await searchParams).year) || planningYear;

    // Only the plan being written now is created on the way. Older ones are there or not.
    const planning = year === planningYear
        ? await getOrCreatePlanning(userId, year)
        : await getPlanningByUserIdAndYear(userId, year);
    if (!planning) redirect("/dashboard/year");

    return (
        <PlanningView planning={planning} canEdit={year === planningYear} />
    );
}
