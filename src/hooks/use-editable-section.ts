"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ActionResult } from "@/lib/actions/result";

interface UseEditableSectionProps<T> {
    initialValue: T;
    onSave: (value: T) => Promise<ActionResult<unknown>>;
    successMessage?: string;
    errorMessage?: string;
    onSaveSuccess?: () => void;
}

export function useEditableSection<T>({
    initialValue,
    onSave,
    successMessage = "Saved successfully",
    errorMessage = "Failed to save",
    onSaveSuccess,
}: UseEditableSectionProps<T>) {
    const router = useRouter();
    const [isEditing, setEditing] = useState(false);
    const editing = useRef(false);
    const [isSaving, setIsSaving] = useState(false);
    const [value, setValue] = useState<T>(initialValue);

    const setIsEditing = (on: boolean) => {
        editing.current = on;
        setEditing(on);
    };

    // Saving another section loads the page again. What is being written here stays.
    useEffect(() => {
        if (!editing.current) setValue(initialValue);
    }, [initialValue]);

    const handleSave = async () => {
        setIsSaving(true);
        try {
            const result = await onSave(value);
            if (result.success) {
                toast.success(successMessage);
                setIsEditing(false);
                router.refresh();
                onSaveSuccess?.();
            } else {
                toast.error(result.error || errorMessage);
            }
        } catch (error) {
            console.error("Save error:", error);
            toast.error(errorMessage);
        } finally {
            setIsSaving(false);
        }
    };

    const handleCancel = () => {
        setValue(initialValue);
        setIsEditing(false);
    };

    return {
        isEditing,
        setIsEditing,
        isSaving,
        value,
        setValue,
        handleSave,
        handleCancel
    };
}
