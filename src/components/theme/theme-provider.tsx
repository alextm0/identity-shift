'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { MotionConfig } from 'framer-motion';
import { Toaster } from 'sonner';
import { GlobalOverlays } from '@/components/theme/global-overlays';
import { installClientErrorCapture } from '@/lib/feedback/client-errors';
import { themeToCssVars } from '@/lib/theme/derive';
import { colorOver } from '@/lib/theme/oklch';
import {
    selectActiveResolvedTheme, selectActiveThemeId, selectResolvedMode, subscribeToStorage, useThemeStore,
} from '@/lib/theme/use-theme-store';
import type { ThemeState, ThemeTokenMap } from '@/lib/theme/types';

const CROSSFADE_MS = 180;

/** On a phone the page itself touches the browser bar, elsewhere the frame around it does. */
function paintBrowserBar(vars: ThemeTokenMap) {
    const pageFillsScreen = window.innerWidth < 768 && window.location.pathname !== '/';
    const hasGlow = pageFillsScreen && document.documentElement.dataset.theme !== 'neutral';
    const sheet = vars[pageFillsScreen ? '--surface-1' : '--surface-0'];
    // The same share as in diri-glow
    const color = hasGlow ? colorOver(vars['--primary-bg'], 0.2, sheet) : sheet;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}

function paint(state: ThemeState) {
    const root = document.documentElement;
    const theme = selectActiveResolvedTheme(state);
    const vars = themeToCssVars(theme);
    for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
    root.style.colorScheme = theme.mode;
    root.dataset.theme = selectActiveThemeId(state);
    root.dataset.mode = theme.mode;
    root.dataset.density = state.prefs.density;
    paintBrowserBar(vars);
}

/** Shows the active theme on <html> and follows the store, other tabs and the system. */
function useThemeOnDocument() {
    useEffect(() => {
        const root = document.documentElement;
        const { hydrateFromStorage, setSystemDark } = useThemeStore.getState();
        hydrateFromStorage();
        paint(useThemeStore.getState());

        let fade: ReturnType<typeof setTimeout> | undefined;
        const stopPainting = useThemeStore.subscribe((state, before) => {
            const recolored = selectActiveResolvedTheme(state) !== selectActiveResolvedTheme(before);
            if (!recolored && state.prefs.density === before.prefs.density) return;
            if (recolored) {
                root.dataset.themeTransition = 'true';
                clearTimeout(fade);
                fade = setTimeout(() => delete root.dataset.themeTransition, CROSSFADE_MS + 40);
            }
            paint(state);
        });
        const stopStorage = subscribeToStorage();
        const system = window.matchMedia?.('(prefers-color-scheme: dark)');
        const onSystem = (event: MediaQueryListEvent) => setSystemDark(event.matches);
        system?.addEventListener('change', onSystem);

        return () => {
            clearTimeout(fade);
            delete root.dataset.themeTransition;
            stopPainting();
            stopStorage();
            system?.removeEventListener('change', onSystem);
        };
    }, []);

    // A page change can write the default browser bar colour again.
    const pathname = usePathname();
    useEffect(() => {
        paintBrowserBar(themeToCssVars(selectActiveResolvedTheme(useThemeStore.getState())));
    }, [pathname]);
}

function useThemeShortcuts() {
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (!(event.metaKey || event.ctrlKey) || event.altKey || event.repeat || event.isComposing) return;
            const key = event.key.toLowerCase();
            const { isPaletteOpen, openPalette, closePalette, toggleMode } = useThemeStore.getState();
            if (key === 'k' && !event.shiftKey) {
                event.preventDefault();
                if (isPaletteOpen) closePalette();
                else openPalette();
            } else if (key === 'l' && event.shiftKey) {
                event.preventDefault();
                toggleMode();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
    useThemeOnDocument();
    useThemeShortcuts();
    useEffect(() => installClientErrorCapture(), []);
    const mode = useThemeStore(selectResolvedMode);

    return (
        <MotionConfig reducedMotion="user">
            <div aria-hidden="true" className="diri-grain" />
            {children}
            <Toaster
                className="app-toaster"
                position="bottom-right"
                mobileOffset={{ bottom: 'calc(var(--tabs-h) + 12px)' }}
                theme={mode}
                closeButton
            />
            <GlobalOverlays />
        </MotionConfig>
    );
}
