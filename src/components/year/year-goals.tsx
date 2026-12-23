"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateGoalDetailsAction } from "@/actions/planning";
import { Segmented } from "@/components/ui/segmented";
import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import type { GoalRecord, YearGoal } from "@/use-cases/year";
import type { GoalOutcome } from "@/lib/validators/planning";
import type { Area } from "@/use-cases/areas";
import { AreaBlock } from "./area-list";
import { GoalRecordRow } from "./goal-record";

const OUTCOMES: { value: GoalOutcome; label: string }[] = [
  { value: "reached", label: "Reached" },
  { value: "partly", label: "Partly" },
  { value: "missed", label: "Not reached" },
];

interface YearGoalsProps {
  planId: string;
  /** The areas that have a goal. */
  areas: Area[];
  records: Record<string, GoalRecord>;
  /** The year is ending or over, so each goal can be answered for. */
  closing: boolean;
  /** The year is not over, so an area can say that nothing is running. */
  open: boolean;
}

/** The goals of the year by area of life, each with the person's own words and the record next to it. */
export function YearGoals({ planId, areas, records, closing, open }: YearGoalsProps) {
  return (
    <ul className="diri-surface-2 divide-y divide-border rounded-2xl">
      {areas.map((area) => (
        <AreaBlock key={area.label} area={area} open={open}>
          {area.goals.map((goal) => (
            <div key={goal.id} className="space-y-3">
              <h4 className="diri-body font-medium wrap-anywhere text-ink">{goal.text}</h4>
              {(goal.whyMatters || goal.definitionOfDone) && (
                <div className="diri-body space-y-1 wrap-anywhere text-ink-secondary">
                  {goal.whyMatters && <p><span className="text-ink-muted">You said: </span>“{goal.whyMatters}”</p>}
                  {goal.definitionOfDone && <p><span className="text-ink-muted">Done when: </span>{goal.definitionOfDone}</p>}
                </div>
              )}
              <GoalRecordRow record={records[goal.id]} />
              {closing && <Outcome planId={planId} goal={goal} />}
            </div>
          ))}
        </AreaBlock>
      ))}
    </ul>
  );
}

function Outcome({ planId, goal }: { planId: string; goal: YearGoal }) {
  const router = useRouter();
  const [value, setValue] = useState<GoalOutcome | null>(goal.outcome ?? null);
  const [isSaving, setIsSaving] = useState(false);

  const save = async (outcome: GoalOutcome) => {
    const before = value;
    setValue(outcome);
    setIsSaving(true);
    try {
      const result = await updateGoalDetailsAction(planId, { goalId: goal.id, updates: { outcome } });
      if (!result.success) throw new Error(result.error);
      // An open plan in the browser would otherwise save the goal without the answer
      usePlanningStore.getState().reset();
      router.refresh();
    } catch {
      setValue(before);
      toast.error("Could not save your answer. Check your connection and try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Segmented
      label={`How did “${goal.text}” end?`}
      value={value}
      options={OUTCOMES}
      onChange={save}
      disabled={isSaving}
      className="max-w-md"
    />
  );
}
