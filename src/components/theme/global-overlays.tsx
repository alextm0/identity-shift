'use client';

import { CommandPalette } from '@/components/command-palette/command-palette';
import { FeedbackDialog } from '@/components/feedback/feedback-dialog';
import { ThemeEditor } from './theme-editor';

export function GlobalOverlays() {
    return (
        <>
            <CommandPalette />
            <ThemeEditor />
            <FeedbackDialog />
        </>
    );
}
