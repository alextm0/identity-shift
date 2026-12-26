"use client";

import { useMemo } from "react";
import { updateWinsAction } from "@/actions/yearly-reviews";
import { useEditableSection } from "@/hooks/use-editable-section";
import { EditableSection } from "./editable-section";
import { WinsField } from "./step-wins";
import { WinList } from "./win-list";

interface EditableWinsSectionProps {
    reviewId: string;
    initialWins: string[];
}

/** Words in the field that were not added yet are saved with the rest. */
const written = ({ wins, draft }: { wins: string[]; draft: string }) => [...wins, draft].map((win) => win.trim()).filter(Boolean);

export function EditableWinsSection({ reviewId, initialWins }: EditableWinsSectionProps) {
    const initialValue = useMemo(() => ({ wins: initialWins, draft: "" }), [initialWins]);
    const {
        isEditing,
        setIsEditing,
        isSaving,
        value,
        setValue,
        handleSave,
        handleCancel
    } = useEditableSection({
        initialValue,
        onSave: async (val) => updateWinsAction(reviewId, written(val)),
        successMessage: "Wins updated",
        errorMessage: "Failed to update wins"
    });
    const shown = written(value);

    return (
        <EditableSection
            title="Wins"
            editLabel="Edit wins"
            isEditing={isEditing}
            isSaving={isSaving}
            onEdit={() => setIsEditing(true)}
            onCancel={handleCancel}
            onSave={handleSave}
        >
            {isEditing ? (
                <WinsField
                    wins={value.wins}
                    draft={value.draft}
                    onDraft={(draft) => setValue((was) => ({ ...was, draft }))}
                    onAdd={(text) => setValue((was) => ({ ...was, wins: [...was.wins, text] }))}
                    onUpdate={(index, text) => setValue((was) => ({ ...was, wins: was.wins.map((win, i) => (i === index ? text : win)) }))}
                    onRemove={(index) => setValue((was) => ({ ...was, wins: was.wins.filter((_, i) => i !== index) }))}
                />
            ) : shown.length > 0 ? (
                <WinList wins={shown} />
            ) : (
                <p className="diri-surface-2 diri-body rounded-2xl p-4 text-ink-secondary">No wins recorded</p>
            )}
        </EditableSection>
    );
}
