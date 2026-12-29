"use client";

import { useId, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Flag, Heart } from "lucide-react";
import { toast } from "sonner";
import { updateGoalDetailsAction } from "@/actions/planning";
import { AreaTile } from "@/components/ui/area-tile";
import { Collapse, DisclosureChevron } from "@/components/ui/disclosure";
import { Segmented } from "@/components/ui/segmented";
import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import type { GoalRecord, YearGoal } from "@/use-cases/year";
import type { GoalOutcome } from "@/lib/validators/planning";
import { areaLook } from "@/lib/life-areas";
import { inWheelOrder } from "@/use-cases/areas";
import { GoalWeeks, keptShare, Served } from "./goal-record";

const OUTCOMES: { value: GoalOutcome; label: string }[] = [
  { value: "reached", label: "Reached" },
  { value: "partly", label: "Partly" },
  { value: "missed", label: "Not reached" },
];

interface YearGoalsProps {
  planId: string;
  goals: YearGoal[];
  records: Record<string, GoalRecord>;
  /** The year is ending or over, so each goal can be answered for. */
  closing: boolean;
}

/** The goals of the year: what it is, and how much was kept. The words behind a goal open with a tap. */
export function YearGoals({ planId, goals, records, closing }: YearGoalsProps) {
  return (
    <ul className="flex flex-col gap-3">
      {inWheelOrder(goals).map((goal) => (
        <Goal key={goal.id} goal={goal} record={records[goal.id]}>
          {closing && <Outcome planId={planId} goal={goal} />}
        </Goal>
      ))}
    </ul>
  );
}

function Goal({ goal, record, children }: { goal: YearGoal; record?: GoalRecord; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const share = keptShare(record);
  const experiments = record?.experiments ?? [];
  const hasMore = Boolean(goal.whyMatters || goal.definitionOfDone || experiments.length > 0);
  const { label } = areaLook(goal.category);

  const row = (
    <>
      <AreaTile area={goal.category} className="size-11" />
      <span className="min-w-0 flex-1">
        <span className="diri-body block font-medium wrap-anywhere text-ink">{goal.text}<span className="sr-only">, {label}</span></span>
        <GoalWeeks record={record} />
      </span>
      {share !== null && <span className="diri-title shrink-0 tabular-nums text-ink">{share}%<span className="sr-only"> kept</span></span>}
    </>
  );

  return (
    <li className="diri-surface-2 overflow-clip rounded-2xl">
      {hasMore ? (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={() => setOpen(!open)}
          className="flex w-full items-center gap-3 p-3 pr-4 text-left transition-colors duration-140 hover:bg-fill-hover focus-visible:rounded-2xl focus-visible:-outline-offset-2"
        >
          {row}
          <DisclosureChevron open={open} />
        </button>
      ) : <div className="flex items-center gap-3 p-3 pr-4">{row}</div>}
      <Collapse id={id} open={open}>
        <div className="diri-body flex flex-col gap-3 px-4 pt-1 pb-4 wrap-anywhere text-ink-secondary">
          {goal.whyMatters && (
            <p className="flex gap-3"><Heart className="mt-0.5 size-4.5 shrink-0 text-link" strokeWidth={2} aria-hidden /><span><span className="sr-only">Why: </span>{goal.whyMatters}</span></p>
          )}
          {goal.definitionOfDone && (
            <p className="flex gap-3"><Flag className="mt-0.5 size-4.5 shrink-0 text-status-active-ink" strokeWidth={2} aria-hidden /><span><span className="sr-only">Done when: </span>{goal.definitionOfDone}</span></p>
          )}
          {experiments.length > 0 && <Served experiments={experiments} />}
        </div>
      </Collapse>
      {children && <div className="px-3 pb-3">{children}</div>}
    </li>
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
    />
  );
}
