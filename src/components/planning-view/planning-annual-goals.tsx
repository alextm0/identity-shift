import type { SimplifiedGoal, AnnualGoal } from "@/lib/validators";
import { PlanningGoalItem } from "@/components/planning-view/planning-goal-item";

interface PlanningAnnualGoalsProps {
    goals: (AnnualGoal | SimplifiedGoal)[];
    planningId: string;
}

export function PlanningAnnualGoals({ goals, planningId }: PlanningAnnualGoalsProps) {
    return (
        <section aria-labelledby="annual-goals-title" className="flex flex-col gap-3">
            <h2 id="annual-goals-title" className="diri-title text-ink">Goals</h2>
            <ul className="diri-surface-2 divide-y divide-border overflow-clip rounded-2xl">
                {goals.map((goal) => (
                    <PlanningGoalItem key={goal.id} goal={goal} planningId={planningId} />
                ))}
            </ul>
        </section>
    );
}
