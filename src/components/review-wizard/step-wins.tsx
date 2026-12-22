"use client";

import { useReviewStore } from "@/hooks/stores/use-review-store";
import { DEFAULT_MAX_WINS } from "@/lib/constants/review";
import { WinFields } from "./win-fields";

export function StepWins() {
    const { wins, addWin, removeWin, updateWin } = useReviewStore();

    return (
        <WinFields
            wins={wins}
            placeholder="What did you achieve?"
            canAdd={wins.length < DEFAULT_MAX_WINS}
            canRemove={wins.length > 1}
            onChange={updateWin}
            onRemove={removeWin}
            onAdd={addWin}
        />
    );
}
