import { getRequiredSession } from "@/lib/auth/server";
import { getPlanningByUserIdAndYear } from "@/data-access/planning";
import { getCurrentReviewAndPlanningYears } from "@/lib/date-utils";
import { getUserNow } from "@/lib/user-time-zone";
import type { PlanningWithTypedFields } from "@/lib/types";

function hasGoals(p: PlanningWithTypedFields | undefined): boolean {
    if (!p) return false;
    return (p.annualGoals?.length ?? 0) > 0
        || (p.activeGoals?.length ?? 0) > 0
        || (p.goals?.length ?? 0) > 0;
}

export async function getPlanningData() {
    const session = await getRequiredSession();
    const userId = session.user.id;
    const { planningYear } = getCurrentReviewAndPlanningYears(await getUserNow(userId));
    let planning = await getPlanningByUserIdAndYear(userId, planningYear);

    // In December the "planning year" is next year, whose plan usually isn't
    // written yet. Without a fallback the user can't start a sprint (and so
    // can't log anything) until they finish a full yearly plan. Fall back to
    // the previous year's plan so existing goals stay usable.
    if (!hasGoals(planning)) {
        const previous = await getPlanningByUserIdAndYear(userId, planningYear - 1);
        if (hasGoals(previous)) {
            planning = previous;
        }
    }

    return {
        planning,
        userId: session.user.id
    };
}
