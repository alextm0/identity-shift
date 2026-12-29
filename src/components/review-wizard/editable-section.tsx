import { useEffect, useId, useRef, type ReactNode } from "react";
import { DotLoader } from "@/components/motion/dot-loader";
import { Button } from "@/components/ui/button";

interface EditableSectionProps {
    title: string;
    editLabel: string;
    isEditing: boolean;
    isSaving: boolean;
    onEdit: () => void;
    onCancel: () => void;
    onSave: () => void;
    children: ReactNode;
}

/** A part of a finished review: read it, or change it in place. */
export function EditableSection({ title, editLabel, isEditing, isSaving, onEdit, onCancel, onSave, children }: EditableSectionProps) {
    const id = useId();
    const editButton = useRef<HTMLButtonElement>(null);
    const wasEditing = useRef(false);

    useEffect(() => {
        if (wasEditing.current && !isEditing && document.activeElement === document.body) editButton.current?.focus();
        wasEditing.current = isEditing;
    }, [isEditing]);

    return (
        <section aria-labelledby={id} className="flex flex-col gap-3">
            <div className="flex min-h-[var(--control-h-sm)] items-center justify-between gap-4">
                <h2 id={id} className="diri-title text-ink">{title}</h2>
                {!isEditing && (
                    <Button ref={editButton} onClick={onEdit} variant="outline" size="sm" aria-label={editLabel}>Edit</Button>
                )}
            </div>
            {children}
            {isEditing && (
                <div className="flex justify-end gap-2">
                    <Button onClick={onCancel} variant="ghost">Cancel</Button>
                    <Button onClick={onSave} disabled={isSaving}>
                        {isSaving && <DotLoader label="Saving" />}
                        Save
                    </Button>
                </div>
            )}
        </section>
    );
}
