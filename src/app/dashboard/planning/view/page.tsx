import type { Metadata } from "next";
import { verifySession } from "@/lib/auth/server";
import { getOrCreatePlanning } from "@/data-access/planning";
import { toPlanningWithTypedFields } from "@/lib/type-helpers";
import { PlanningView } from "@/components/planning-view/planning-view";

export const metadata: Metadata = { title: "Yearly plan" };

export default async function PlanningViewPage() {
    const session = await verifySession();
    const userId = session.user.id;

    // Get planning for user (consistent with main planning page)
    const planning = await getOrCreatePlanning(userId);

    const typedPlanning = toPlanningWithTypedFields(planning);

    return (
        <PlanningView planning={typedPlanning} />
    );
}
