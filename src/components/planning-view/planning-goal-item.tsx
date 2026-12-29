"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { updateGoalDetailsAction } from "@/actions/planning";
import { usePlanningStore } from "@/hooks/stores/use-planning-store";
import { DotLoader } from "@/components/motion/dot-loader";
import { Collapse, DisclosureChevron } from "@/components/ui/disclosure";
import { AreaTile } from "@/components/ui/area-tile";
import { areaLook } from "@/lib/life-areas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { SimplifiedGoal, AnnualGoal } from "@/lib/validators";

interface PlanningGoalItemProps {
    goal: AnnualGoal | SimplifiedGoal;
    planningId: string;
}

export function PlanningGoalItem({ goal, planningId }: PlanningGoalItemProps) {
    const { definitionOfDone = "", whyMatters = "" } = goal as Partial<AnnualGoal>;
    const [isExpanded, setIsExpanded] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [editedText, setEditedText] = useState(goal.text);
    const [editedDoD, setEditedDoD] = useState(definitionOfDone);
    const [editedWhy, setEditedWhy] = useState(whyMatters);
    const router = useRouter();
    const id = useId();
    const editButton = useRef<HTMLButtonElement>(null);
    const wasEditing = useRef(false);

    useEffect(() => {
        if (wasEditing.current && !isEditing && document.activeElement === document.body) editButton.current?.focus();
        wasEditing.current = isEditing;
    }, [isEditing]);

    const startEditing = () => {
        setIsExpanded(true);
        setIsEditing(true);
    };

    const handleSave = async () => {
        if (!editedText.trim()) {
            toast.error("A goal needs a name");
            return;
        }
        setIsSaving(true);
        try {
            const result = await updateGoalDetailsAction(planningId, {
                goalId: goal.id,
                updates: {
                    text: editedText,
                    definitionOfDone: editedDoD,
                    whyMatters: editedWhy
                }
            });

            if (result.success) {
                toast.success("Goal updated");
                // "Edit plan" would otherwise start from the goal as it was, and save that
                usePlanningStore.getState().reset();
                setIsEditing(false);
                router.refresh();
            } else {
                toast.error(result.error || "Failed to update goal");
            }
        } catch {
            toast.error("Could not save. Check your connection and try again.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleCancel = () => {
        setEditedText(goal.text);
        setEditedDoD(definitionOfDone);
        setEditedWhy(whyMatters);
        setIsEditing(false);
    };

    if (isEditing) {
        return (
            <li className="flex flex-col gap-5 p-4">
                <div className="flex flex-col gap-2">
                    <Label className="block" htmlFor={`${id}-text`}>Goal</Label>
                    <Input
                        id={`${id}-text`}
                        value={editedText}
                        onChange={(e) => setEditedText(e.target.value)}
                        placeholder="Goal title"
                        autoFocus
                    />
                </div>
                <div className="flex flex-col gap-2">
                    <Label className="block" htmlFor={`${id}-done`}>I’ll know I made it when</Label>
                    <Textarea
                        id={`${id}-done`}
                        value={editedDoD}
                        onChange={(e) => setEditedDoD(e.target.value)}
                    />
                </div>
                <div className="flex flex-col gap-2">
                    <Label className="block" htmlFor={`${id}-why`}>I want it because</Label>
                    <Textarea
                        id={`${id}-why`}
                        value={editedWhy}
                        onChange={(e) => setEditedWhy(e.target.value)}
                    />
                </div>
                <div className="flex justify-end gap-2">
                    <Button onClick={handleCancel} variant="ghost">Cancel</Button>
                    <Button onClick={handleSave} disabled={isSaving}>
                        {isSaving && <DotLoader label="Saving" />}
                        Save
                    </Button>
                </div>
            </li>
        );
    }

    return (
        <li>
            {/* The toggle covers the whole row; the edit button lies on top of it. */}
            <div className="relative flex items-center gap-2 p-3 pr-4 transition-colors duration-140 hover:bg-fill-hover">
                <button
                    type="button"
                    onClick={() => setIsExpanded(!isExpanded)}
                    aria-expanded={isExpanded}
                    aria-controls={isExpanded ? id : undefined}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus"
                >
                    <AreaTile area={goal.category} className="size-11" />
                    <span className="diri-body min-w-0 font-medium wrap-anywhere text-pretty text-ink">{goal.text}</span>
                    {goal.category && <span className="sr-only">, {areaLook(goal.category).label}</span>}
                </button>
                <Button
                    ref={editButton}
                    onClick={startEditing}
                    variant="ghost"
                    size="icon"
                    className="relative z-10"
                    aria-label={`Edit goal: ${goal.text}`}
                >
                    <Pencil className="size-4" strokeWidth={1.75} aria-hidden />
                </Button>
                <DisclosureChevron open={isExpanded} />
            </div>
            <Collapse id={id} open={isExpanded}>
                <dl className="diri-body flex flex-col gap-3 px-4 pb-4 pt-1">
                    <div>
                        <dt className="diri-caption text-ink-muted">I’ll know I made it when</dt>
                        <dd className="mt-0.5 whitespace-pre-wrap text-ink-secondary">{definitionOfDone || "Not written yet"}</dd>
                    </div>
                    {whyMatters && (
                        <div>
                            <dt className="diri-caption text-ink-muted">I want it because</dt>
                            <dd className="mt-0.5 whitespace-pre-wrap text-ink-secondary">{whyMatters}</dd>
                        </div>
                    )}
                </dl>
            </Collapse>
        </li>
    );
}
