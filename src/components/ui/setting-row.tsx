import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** One setting: what it is on the left, its control on the right. */
export function SettingRow({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
            <div className="min-w-0">
                <p id={id} className="diri-body text-ink">{label}</p>
                {hint && <p id={`${id}-hint`} className="diri-caption text-ink-secondary">{hint}</p>}
            </div>
            {children}
        </div>
    );
}

interface SwitchProps {
    labelledBy: string;
    checked: boolean;
    disabled?: boolean;
    onChange: (on: boolean) => void;
}

export function Switch({ labelledBy, checked, disabled, onChange }: SwitchProps) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-labelledby={labelledBy}
            aria-describedby={`${labelledBy}-hint`}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            className={cn(
                'diri-focus relative h-5.5 w-9.5 shrink-0 rounded-full border transition-colors duration-140 before:absolute before:-inset-3 disabled:cursor-not-allowed disabled:opacity-50',
                checked ? 'border-primary bg-primary' : 'border-ink-muted'
            )}
        >
            <span
                className={cn(
                    'absolute top-1/2 left-[3px] size-3.5 -translate-y-1/2 rounded-full transition-[translate,background-color] duration-140 ease-diri',
                    checked ? 'translate-x-4 bg-primary-foreground' : 'bg-ink-muted'
                )}
            />
        </button>
    );
}
