"use client";

import { useEffect, useRef } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MAX_WIN_LENGTH } from "@/lib/constants/review";

interface WinFieldsProps {
    wins: string[];
    placeholder: string;
    canAdd?: boolean;
    canRemove?: boolean;
    onChange: (index: number, value: string) => void;
    onRemove: (index: number) => void;
    onAdd: () => void;
}

/** One field per win. A new field gets the cursor. */
export function WinFields({ wins, placeholder, canAdd = true, canRemove = true, onChange, onRemove, onAdd }: WinFieldsProps) {
    const listRef = useRef<HTMLOListElement>(null);
    const added = useRef(false);

    useEffect(() => {
        if (!added.current) return;
        added.current = false;
        listRef.current?.querySelector<HTMLTextAreaElement>("li:last-child textarea")?.focus();
    }, [wins.length]);

    const handleAdd = () => {
        added.current = true;
        onAdd();
    };

    return (
        <div className="space-y-3">
            {wins.length > 0 && (
                <ol ref={listRef} className="space-y-2">
                    {wins.map((win, i) => (
                        <li key={i} className="flex items-start gap-1">
                            <Textarea
                                aria-label={`Win ${i + 1}`}
                                value={win}
                                onChange={(e) => onChange(i, e.target.value)}
                                placeholder={placeholder}
                                rows={1}
                                maxLength={MAX_WIN_LENGTH}
                                className="field-sizing-content min-h-11 flex-1 resize-none"
                            />
                            {canRemove && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => onRemove(i)}
                                    aria-label={`Remove win ${i + 1}`}
                                    className="my-1 pointer-coarse:my-0"
                                >
                                    <X className="size-4" aria-hidden />
                                </Button>
                            )}
                        </li>
                    ))}
                </ol>
            )}
            {canAdd && (
                <Button type="button" variant="ghost" onClick={handleAdd} className="-ml-[var(--control-pad-x)]">
                    <Plus className="size-4" aria-hidden />
                    Add a win
                </Button>
            )}
        </div>
    );
}
