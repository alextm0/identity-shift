import type { Metadata } from "next";
import { verifySession } from "@/lib/auth/server";
import { getOrCreatePlanning, getPlanningByUserIdAndYear } from "@/data-access/planning";
import { getSprints } from "@/data-access/sprints";
import { yearGoals } from "@/use-cases/year";
import { getCurrentReviewAndPlanningYears } from "@/lib/date-utils";
import { getUserNow } from "@/lib/user-time-zone";
import { GoTo } from "@/components/layout/go-to";
import { PlanningView } from "@/components/planning-view/planning-view";

export const metadata: Metadata = { title: "Yearly plan" };

export default async function PlanningViewPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
    const session = await verifySession();
    const userId = session.user.id;

    const { planningYear } = getCurrentReviewAndPlanningYears(await getUserNow(userId));
    const year = Number((await searchParams).year) || planningYear;

    // Only the plan being written now is created on the way. Older ones are there or not.
    const planning = year === planningYear
        ? await getOrCreatePlanning(userId, year)
        : await getPlanningByUserIdAndYear(userId, year);
    if (!planning) return <GoTo href="/dashboard/year" />;

    // A finished plan starts to work with the first experiment for one of its goals
    const canEdit = year === planningYear;
    const open = canEdit && planning.status === "completed" ? (await getSprints(userId)).filter((sprint) => sprint.active) : null;
    const goalIds = new Set(yearGoals(planning).map((goal) => goal.id));
    const served = open?.some((sprint) => sprint.goals.some((goal) => goalIds.has(goal.goalId)));
    const next = !open || served || goalIds.size === 0 ? null
        : open.length > 0 ? { href: "/dashboard/sprint", label: "Attach your experiment" } : { href: "/dashboard/start", label: "Start an experiment" };

    return (
        <PlanningView planning={planning} canEdit={canEdit} next={next} />
    );
}
