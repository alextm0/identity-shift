"use client";

import { updateWheelRatingsAction } from "@/actions/yearly-reviews";
import { WheelOfLife } from "@/components/ui/WheelOfLife";
import { useEditableSection } from "@/hooks/use-editable-section";
import { prepareWheelValues, type DimensionInfo } from "@/lib/utils/dimension-analysis";
import { detectWheelPreset, type WheelPreset, type WheelRatings } from "@/lib/validators/yearly-review";
import { EditableSection } from "./editable-section";

interface EditableWheelSectionProps {
    reviewId: string;
    initialRatings: WheelRatings;
    defaultPreset?: WheelPreset;
    showWeakStrong?: boolean;
    highlightedArea?: string | null;
    weakDimensions?: DimensionInfo[];
    strongDimensions?: DimensionInfo[];
}

function Areas({ title, areas }: { title: string; areas: DimensionInfo[] }) {
    if (areas.length === 0) return null;
    return (
        <div>
            <h3 className="diri-caption text-ink-secondary">{title}</h3>
            <ul className="diri-body mt-1 space-y-0.5 text-ink">
                {areas.map((area) => (
                    <li key={area.key} className="flex justify-between gap-4">
                        {area.label}
                        <span className="tabular-nums text-ink-secondary">{area.score} of 10</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

export function EditableWheelSection({
    reviewId,
    initialRatings,
    defaultPreset,
    showWeakStrong = false,
    highlightedArea = null,
    weakDimensions = [],
    strongDimensions = []
}: EditableWheelSectionProps) {
    const {
        isEditing,
        setIsEditing,
        isSaving,
        value: ratings,
        setValue: setRatings,
        handleSave,
        handleCancel
    } = useEditableSection({
        initialValue: initialRatings,
        onSave: async (val) => updateWheelRatingsAction(reviewId, val),
        successMessage: "Wheel ratings updated",
        errorMessage: "Failed to update ratings"
    });

    const preset = detectWheelPreset(ratings, defaultPreset);

    return (
        <EditableSection
            title="Wheel of life"
            editLabel="Edit wheel of life"
            isEditing={isEditing}
            isSaving={isSaving}
            onEdit={() => setIsEditing(true)}
            onCancel={handleCancel}
            onSave={handleSave}
        >
            <div className="diri-surface-2 rounded-2xl">
                <div className="mx-auto max-w-lg p-2">
                    <WheelOfLife
                        values={prepareWheelValues(ratings, preset)}
                        onChange={(dimension, value) => {
                            if (isEditing) {
                                setRatings(prev => ({ ...prev, [dimension]: value }));
                            }
                        }}
                        highlightedArea={isEditing ? null : highlightedArea}
                        showWeakStrong={isEditing ? false : showWeakStrong}
                        interactive={isEditing}
                        useDimensionLabels={true}
                    />
                </div>
                {!isEditing && (weakDimensions.length > 0 || strongDimensions.length > 0) && (
                    <div className="grid gap-4 border-t border-border p-4 sm:grid-cols-2 sm:gap-8">
                        <Areas title="Weakest areas" areas={weakDimensions} />
                        <Areas title="Strongest areas" areas={strongDimensions} />
                    </div>
                )}
            </div>
        </EditableSection>
    );
}
