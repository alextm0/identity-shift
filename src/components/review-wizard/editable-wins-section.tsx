"use client";

import { updateWinsAction } from "@/actions/yearly-reviews";
import { useEditableSection } from "@/hooks/use-editable-section";
import { EditableSection } from "./editable-section";
import { WinFields } from "./win-fields";
import { WinList } from "./win-list";

interface EditableWinsSectionProps {
    reviewId: string;
    initialWins: string[];
}

export function EditableWinsSection({
    reviewId,
    initialWins,
}: EditableWinsSectionProps) {
    const {
        isEditing,
        setIsEditing,
        isSaving,
        value: wins,
        setValue: setWins,
        handleSave,
        handleCancel
    } = useEditableSection({
        initialValue: initialWins || [],
        onSave: async (val) => {
            const filteredWins = val.filter(w => w.trim() !== "");
            return updateWinsAction(reviewId, filteredWins);
        },
        successMessage: "Wins updated",
        errorMessage: "Failed to update wins"
    });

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
                <WinFields
                    wins={wins}
                    placeholder="What did you achieve?"
                    onChange={(index, val) => setWins(wins.map((w, i) => (i === index ? val : w)))}
                    onRemove={(index) => setWins(wins.filter((_, i) => i !== index))}
                    onAdd={() => setWins([...wins, ""])}
                />
            ) : wins.length > 0 ? (
                <WinList wins={wins} />
            ) : (
                <p className="diri-surface-2 diri-body rounded-2xl p-4 text-ink-secondary">No wins recorded</p>
            )}
        </EditableSection>
    );
}
