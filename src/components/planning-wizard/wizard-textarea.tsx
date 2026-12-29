import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/** The count only helps when there is little room left. */
const COUNT_FROM = 0.8;

interface WizardTextareaProps {
    id: string;
    label: ReactNode;
    /** The title of the step already asks it. */
    hideLabel?: boolean;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    maxLength: number;
    rows?: number;
}

export function WizardTextarea({ id, label, hideLabel, value, onChange, placeholder, maxLength, rows = 6 }: WizardTextareaProps) {
    return (
        <div className="flex flex-col gap-2">
            <Label htmlFor={id} className={cn("diri-subtitle block text-pretty text-ink", hideLabel && "sr-only")}>{label}</Label>
            <Textarea
                id={id}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                maxLength={maxLength}
                rows={rows}
                className="block rounded-2xl p-4"
            />
            {value.length >= maxLength * COUNT_FROM && (
                <p className="diri-caption text-right tabular-nums text-ink-secondary">
                    {value.length} of {maxLength} characters
                </p>
            )}
        </div>
    );
}
