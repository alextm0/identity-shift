import { readFileSync } from 'node:fs';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@/components/theme/theme-provider';
import { resolvePresetTheme, themeToCssVars } from '@/lib/theme/derive';
import { DEFAULT_PREFERENCES, THEME_STORAGE_KEY, serializeThemePreferences } from '@/lib/theme/storage';
import { useThemeStore } from '@/lib/theme/use-theme-store';

vi.mock('next/navigation', () => ({ usePathname: () => '/dashboard', useRouter: () => ({ push: vi.fn() }) }));

const root = document.documentElement;
const surface = () => root.style.getPropertyValue('--surface-0');
const save = (prefs: Partial<typeof DEFAULT_PREFERENCES>) =>
    localStorage.setItem(THEME_STORAGE_KEY, serializeThemePreferences({ ...DEFAULT_PREFERENCES, ...prefs }));

beforeEach(() => {
    localStorage.clear();
    useThemeStore.setState(useThemeStore.getInitialState(), true);
});

afterEach(() => {
    vi.useRealTimers();
    root.removeAttribute('style');
    for (const key of Object.keys(root.dataset)) delete root.dataset[key];
});

describe('ThemeProvider', () => {
    it('hydrates without a mismatch when another theme is saved', async () => {
        const app = <ThemeProvider><p>Today</p></ThemeProvider>;
        const container = document.createElement('div');
        document.body.append(container);
        container.innerHTML = renderToString(app);
        save({ mode: 'light', preset: 'catppuccin' });
        const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
        const recovered = vi.fn();

        const reactRoot = await act(async () => hydrateRoot(container, app, { onRecoverableError: recovered }));

        expect(recovered).not.toHaveBeenCalled();
        expect(errors).not.toHaveBeenCalled();
        expect(root.dataset).toMatchObject({ mode: 'light', theme: 'catppuccin', density: 'default' });
        expect(surface()).toBe(resolvePresetTheme('catppuccin', false, true).surfaces[0]);
        await act(async () => reactRoot.unmount());
        container.remove();
        errors.mockRestore();
    });

    it('fades between themes, then stops', () => {
        render(<ThemeProvider><p>Today</p></ThemeProvider>);
        expect(root.dataset.themeTransition).toBeUndefined();
        vi.useFakeTimers();
        act(() => useThemeStore.getState().selectPreset('nord'));
        expect(root.dataset).toMatchObject({ theme: 'nord', themeTransition: 'true' });
        expect(surface()).toBe('#1C2028');
        act(() => vi.advanceTimersByTime(300));
        expect(root.dataset.themeTransition).toBeUndefined();
    });

    it('applies a density change without a colour fade', () => {
        render(<ThemeProvider><p>Today</p></ThemeProvider>);
        act(() => useThemeStore.getState().setDensity('compact'));
        expect(root.dataset.density).toBe('compact');
        expect(root.dataset.themeTransition).toBeUndefined();
    });

    it.each([{ metaKey: true }, { ctrlKey: true }])('opens and closes the palette with K and %o', (modifier) => {
        render(<ThemeProvider><input aria-label="Note" /></ThemeProvider>);
        const input = screen.getByLabelText('Note');
        expect(fireEvent.keyDown(input, { key: 'k', ...modifier })).toBe(false);
        expect(useThemeStore.getState().isPaletteOpen).toBe(true);
        fireEvent.keyDown(input, { key: 'k', ...modifier });
        expect(useThemeStore.getState().isPaletteOpen).toBe(false);
        fireEvent.keyDown(input, { key: 'k' });
        expect(useThemeStore.getState().isPaletteOpen).toBe(false);
    });

    it('switches light and dark with Shift and L', () => {
        render(<ThemeProvider><p>Today</p></ThemeProvider>);
        fireEvent.keyDown(document.body, { key: 'L', metaKey: true, shiftKey: true });
        expect(root.dataset.mode).toBe('light');
        fireEvent.keyDown(document.body, { key: 'L', ctrlKey: true, shiftKey: true });
        expect(root.dataset.mode).toBe('dark');
    });
});

describe('globals.css', () => {
    const css = readFileSync('src/app/globals.css', 'utf8');
    const block = (selector: string) => {
        const start = css.indexOf(`\n${selector} {`);
        return css.slice(start, css.indexOf('\n}', start));
    };

    it.each([[':root', true], [':root[data-mode="light"]', false]] as const)(
        'starts %s with the colours of the neutral theme',
        (selector, dark) => {
            const rules = block(selector);
            for (const [name, value] of Object.entries(themeToCssVars(resolvePresetTheme('neutral', dark, true)))) {
                expect(rules).toContain(`${name}: ${value};`);
            }
        },
    );
});
