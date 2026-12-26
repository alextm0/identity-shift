"use client";

import { Trophy } from "lucide-react";
import { EntryList, EntryMark } from "@/components/ui/entry-list";
import { useReviewStore } from "@/hooks/stores/use-review-store";
import { DEFAULT_MAX_WINS, MAX_WIN_LENGTH } from "@/lib/constants/review";

interface WinsFieldProps {
    wins: string[];
    maxItems?: number;
    onAdd: (text: string) => void;
    onUpdate: (index: number, text: string) => void;
    onRemove: (index: number) => void;
    draft?: string;
    onDraft?: (text: string) => void;
}

/** The wins of a year, in the wizard and in the finished review. */
export function WinsField({ wins, onUpdate, onRemove, ...props }: WinsFieldProps) {
    return (
        <EntryList
            noun="Win"
            items={wins.map((text, i) => ({ id: String(i), text }))}
            placeholder="I finally…"
            maxLength={MAX_WIN_LENGTH}
            mark={() => <EntryMark className="bg-status-waiting/16 text-status-waiting-ink"><Trophy strokeWidth={1.75} /></EntryMark>}
            onUpdate={(id, text) => onUpdate(Number(id), text)}
            onRemove={(id) => onRemove(Number(id))}
            {...props}
        />
    );
}

export function StepWins() {
    const { wins, addWin, removeWin, updateWin } = useReviewStore();
    return <WinsField wins={wins} maxItems={DEFAULT_MAX_WINS} onAdd={addWin} onUpdate={updateWin} onRemove={removeWin} />;
}
