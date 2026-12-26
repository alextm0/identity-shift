'use client';

import { useRef, useState, type ReactNode } from 'react';
import { useScrub } from '@/components/motion/use-scrub';
import { tick } from '@/lib/motion/gestures';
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

/** On or off. A tap turns it over, and it can be flicked to either side. */
export function Switch({ labelledBy, checked, disabled, onChange }: SwitchProps) {
    // Where the finger holds it, until it lifts
    const [held, setHeld] = useState<boolean | null>(null);
    const finger = useRef<boolean | null>(null);
    const settle = () => {
        finger.current = null;
        setHeld(null);
    };
    const slide = useScrub({
        onScrub: (x, _y, button) => {
            if (disabled) return;
            const { left, width } = button.getBoundingClientRect();
            const next = x > left + width / 2;
            if (next === finger.current) return;
            if (finger.current !== null) tick();
            finger.current = next;
            setHeld(next);
        },
        onEnd: () => {
            const chosen = finger.current;
            settle();
            if (chosen !== null && chosen !== checked) onChange(chosen);
        },
        onCancel: settle,
    });
    const on = held ?? checked;

    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-labelledby={labelledBy}
            aria-describedby={`${labelledBy}-hint`}
            disabled={disabled}
            {...slide}
            onClick={() => onChange(!checked)}
            className={cn(
                'diri-focus group relative h-5.5 w-9.5 shrink-0 touch-pan-y touch-pinch-zoom select-none rounded-full border transition-colors duration-140 before:absolute before:-inset-3 disabled:cursor-not-allowed disabled:opacity-50',
                on ? 'border-primary bg-primary' : 'border-ink-muted'
            )}
        >
            <span
                className={cn(
                    'absolute top-1/2 left-[3px] h-3.5 w-3.5 -translate-y-1/2 rounded-full transition-[translate,width,background-color] duration-140 ease-diri group-enabled:group-active:w-4.5',
                    on ? 'translate-x-4 bg-primary-foreground group-enabled:group-active:translate-x-3' : 'bg-ink-muted'
                )}
            />
        </button>
    );
}
