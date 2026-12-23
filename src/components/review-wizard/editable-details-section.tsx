"use client";

import { updateOtherDetailsAction } from "@/actions/yearly-reviews";
import { Textarea } from "@/components/ui/textarea";
import { MAX_DETAILS_LENGTH } from "@/lib/constants/review";
import { useEditableSection } from "@/hooks/use-editable-section";
import { EditableSection } from "./editable-section";

interface EditableDetailsSectionProps {
    reviewId: string;
    initialDetails: string | null;
}

export function EditableDetailsSection({
    reviewId,
    initialDetails,
}: EditableDetailsSectionProps) {
    const {
        isEditing,
        setIsEditing,
        isSaving,
        value,
        setValue,
        handleSave,
        handleCancel
    } = useEditableSection({
        initialValue: initialDetails || "",
        onSave: async (val) => updateOtherDetailsAction(reviewId, val),
        successMessage: "Details updated",
        errorMessage: "Failed to update details"
    });

    return (
        <EditableSection
            title="Other details"
            editLabel="Edit details"
            isEditing={isEditing}
            isSaving={isSaving}
            onEdit={() => setIsEditing(true)}
            onCancel={handleCancel}
            onSave={handleSave}
        >
            {isEditing ? (
                <Textarea
                    aria-label="Other details"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder="Add more details about your year..."
                    maxLength={MAX_DETAILS_LENGTH}
                    className="min-h-40"
                    autoFocus
                />
            ) : (
                <div className="diri-surface-2 rounded-2xl p-4">
                    {value ? (
                        <p className="diri-body whitespace-pre-wrap text-pretty text-ink">{value}</p>
                    ) : (
                        <p className="diri-body text-ink-secondary">No details recorded</p>
                    )}
                </div>
            )}
        </EditableSection>
    );
}
