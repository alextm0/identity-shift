'use client';

import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import { selectResolvedMode, useThemeStore } from '@/lib/theme/use-theme-store';

/** Switches between light and dark, and keeps the chosen theme. */
export function ModeToggle() {
    const mode = useThemeStore(selectResolvedMode);
    const label = mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';

    return (
        <Tooltip content={label}>
            <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={label}
                onClick={() => useThemeStore.getState().toggleMode()}
            >
                {/* CSS picks the icon, so it is right before the store has read the saved theme. */}
                <Sun className="hidden size-4 dark:block" strokeWidth={1.75} aria-hidden />
                <Moon className="size-4 dark:hidden" strokeWidth={1.75} aria-hidden />
            </Button>
        </Tooltip>
    );
}
