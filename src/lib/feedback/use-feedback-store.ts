import { create } from 'zustand';
import type { FeedbackKind } from '@/lib/validators/feedback';

export interface OpenFeedbackOptions {
    kind?: FeedbackKind;
    errorDigest?: string;
}

interface FeedbackStoreState {
    open: boolean;
    initialKind: FeedbackKind;
    initialErrorDigest: string | null;
    openFeedback: (options?: OpenFeedbackOptions) => void;
    closeFeedback: () => void;
}

export const useFeedbackStore = create<FeedbackStoreState>((set) => ({
    open: false,
    initialKind: 'bug',
    initialErrorDigest: null,
    openFeedback: (options) =>
        set({
            open: true,
            initialKind: options?.kind ?? 'bug',
            initialErrorDigest: options?.errorDigest ?? null,
        }),
    closeFeedback: () =>
        set({
            open: false,
            initialErrorDigest: null,
        }),
}));

