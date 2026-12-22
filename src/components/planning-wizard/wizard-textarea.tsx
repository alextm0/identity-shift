import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/** The count only helps when there is little room left. */
const COUNT_FROM = 0.8;

interface WizardTextareaProps {
    id: string;
    label: string;
    helper?: string;
    optional?: boolean;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    maxLength: number;
    rows?: number;
}

export function WizardTextarea({
    id,
    label,
    helper,
    optional,
    value,
    onChange,
    placeholder,
    maxLength,
    rows = 6,
}: WizardTextareaProps) {
    return (
        <div className="space-y-2">
            <div className="space-y-0.5">
                <Label htmlFor={id} className="block">
                    {label}
                    {optional && <span className="font-normal text-ink-muted"> Optional</span>}
                </Label>
                {helper && <p id={`${id}-helper`} className="diri-caption text-ink-secondary">{helper}</p>}
            </div>
            <Textarea
                id={id}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                maxLength={maxLength}
                rows={rows}
                aria-describedby={helper ? `${id}-helper` : undefined}
                className="block"
            />
            {value.length >= maxLength * COUNT_FROM && (
                <p className="diri-caption text-right tabular-nums text-ink-secondary">
                    {value.length} of {maxLength} characters
                </p>
            )}
        </div>
    );
}
