"use client";

import { useId, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SPRING_SHEET } from "@/lib/motion/springs";
import { cn } from "@/lib/utils";

interface Item {
    id: string;
    text: string;
}

interface ItemListInputProps<T extends Item> {
    label: string;
    items: T[];
    onAdd: (text: string) => void;
    onRemove: (id: string) => void;
    onUpdate: (id: string, text: string) => void;
    placeholder?: string;
    maxLength?: number;
    renderRightAction?: (item: T) => React.ReactNode;
}

const rowText = "diri-field col-start-1 row-start-1 w-full rounded-lg px-3 py-1.5 pointer-coarse:py-2.5";

export function ItemListInput<T extends Item>({
    label,
    items,
    onAdd,
    onRemove,
    onUpdate,
    placeholder,
    maxLength = 500,
    renderRightAction,
}: ItemListInputProps<T>) {
    const inputId = useId();
    const [newItemText, setNewItemText] = useState("");

    const handleAdd = (e: React.FormEvent) => {
        e.preventDefault();
        if (newItemText.trim()) {
            onAdd(newItemText.trim());
            setNewItemText("");
        }
    };

    return (
        <div className="space-y-4">
            <form onSubmit={handleAdd} className="space-y-2">
                <Label htmlFor={inputId} className="block">{label}</Label>
                <div className="flex gap-2">
                    <Input
                        id={inputId}
                        value={newItemText}
                        onChange={(e) => setNewItemText(e.target.value)}
                        placeholder={placeholder}
                        autoComplete="off"
                        maxLength={maxLength}
                    />
                    <Button type="submit" variant="outline" disabled={!newItemText.trim()}>
                        Add
                    </Button>
                </div>
            </form>

            {items.length > 0 && (
                <ul className="diri-surface-2 divide-y divide-border rounded-2xl">
                    <AnimatePresence initial={false}>
                        {items.map((item) => (
                            <motion.li
                                key={item.id}
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={SPRING_SHEET}
                                className="overflow-hidden"
                            >
                                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-1 gap-y-1 p-1.5 sm:flex">
                                    {/* The hidden copy of the text gives the field its height. */}
                                    <div className="grid min-w-0 sm:flex-1">
                                        <div aria-hidden className={cn(rowText, "invisible whitespace-pre-wrap wrap-break-word")}>
                                            {item.text}{"\u200b"}
                                        </div>
                                        <textarea
                                            rows={1}
                                            value={item.text}
                                            onChange={(e) => onUpdate(item.id, e.target.value)}
                                            aria-label={`Edit: ${item.text}`}
                                            maxLength={maxLength}
                                            className={cn(rowText, "resize-none overflow-hidden border-transparent bg-transparent")}
                                        />
                                    </div>
                                    {renderRightAction && (
                                        <div className="row-start-2 sm:w-48 sm:shrink-0">{renderRightAction(item)}</div>
                                    )}
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        aria-label={`Remove: ${item.text}`}
                                        onClick={() => onRemove(item.id)}
                                    >
                                        <X className="size-4" strokeWidth={1.75} />
                                    </Button>
                                </div>
                            </motion.li>
                        ))}
                    </AnimatePresence>
                </ul>
            )}
        </div>
    );
}
