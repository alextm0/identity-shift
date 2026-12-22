"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { attachGoalAction } from "@/actions/sprints";
import {
  Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import type { GoalChoice } from "@/use-cases/year";

const NONE = "none";

interface GoalSelectProps {
  id?: string;
  label?: string;
  value: string | null;
  choices: GoalChoice[];
  onChange: (goalId: string | null) => void;
  disabled?: boolean;
}

/** Which goal of the year something is for. */
export function GoalSelect({ id, label, value, choices, onChange, disabled }: GoalSelectProps) {
  const years = [...new Set(choices.map((c) => c.year))];
  const selected = choices.some((c) => c.id === value) ? value! : NONE;
  return (
    <Select value={selected} onValueChange={(next) => onChange(next === NONE ? null : next)} disabled={disabled}>
      <SelectTrigger id={id} aria-label={label} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-w-[var(--radix-select-trigger-width)]">
        <SelectItem value={NONE}>No yearly goal</SelectItem>
        {years.map((year) => (
          <SelectGroup key={year}>
            <SelectLabel>{year}</SelectLabel>
            {choices.filter((c) => c.year === year).map((c) => <SelectItem key={c.id} value={c.id}>{c.text}</SelectItem>)}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Attaches something that is already running. The record stays as it is. */
export function AttachGoal({ sprintGoalId, goalId, choices, label }: {
  sprintGoalId: string;
  goalId: string;
  choices: GoalChoice[];
  label: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState<string | null>(goalId);
  const [isSaving, setIsSaving] = useState(false);

  const save = async (next: string | null) => {
    const before = value;
    setValue(next);
    setIsSaving(true);
    try {
      const result = await attachGoalAction({ sprintGoalId, goalId: next });
      if (!result.success) throw new Error(result.error);
      toast.success(next ? "Goal attached" : "Goal removed");
      router.refresh();
    } catch (error) {
      setValue(before);
      toast.error((error instanceof Error && error.message) || "Could not attach the goal.");
    } finally {
      setIsSaving(false);
    }
  };

  return <GoalSelect label={label} value={value} choices={choices} onChange={save} disabled={isSaving} />;
}
