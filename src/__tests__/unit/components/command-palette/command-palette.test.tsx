import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandPalette } from '@/components/command-palette/command-palette';
import { paletteRows, searchRows } from '@/components/command-palette/palette-data';
import { DEFAULT_PREFERENCES, MAX_CUSTOM_THEMES, THEME_STORAGE_KEY, makeCustomTheme } from '@/lib/theme/storage';
import { seedDefault } from '@/lib/theme/presets';
import { resolvePresetTheme } from '@/lib/theme/derive';
import { selectActiveResolvedTheme, useThemeStore } from '@/lib/theme/use-theme-store';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const store = () => useThemeStore.getState();
const input = () => screen.getByRole<HTMLInputElement>('combobox');
const key = (name: string, init = {}) => fireEvent.keyDown(input(), { key: name, ...init });
const type = (value: string) => fireEvent.change(input(), { target: { value } });
const active = () => screen.getByRole('option', { selected: true });
const shows = (preset: 'dusk' | 'nord' | 'gruvbox') =>
    expect(selectActiveResolvedTheme(store())).toBe(resolvePresetTheme(preset, true, true));

function open(page?: 'themes') {
    render(<CommandPalette />);
    act(() => store().openPalette(page));
}

function openThemesFromRoot() {
    open();
    type('theme');
    key('Enter');
}

beforeEach(() => {
    push.mockClear();
    localStorage.clear();
    useThemeStore.setState(useThemeStore.getInitialState(), true);
});

describe('CommandPalette', () => {
    it('highlights one row and names it for screen readers', () => {
        open();
        expect(input()).toHaveFocus();
        expect(active()).toHaveTextContent('Today');
        key('ArrowDown');
        expect(screen.getAllByRole('option', { selected: true })).toHaveLength(1);
        expect(active()).toHaveTextContent('Experiment');
        expect(input()).toHaveAttribute('aria-activedescendant', active().id);
    });

    it('goes to a page and closes', () => {
        open();
        type('week');
        key('Enter');
        expect(push).toHaveBeenCalledExactlyOnceWith('/dashboard/weekly');
        expect(store().isPaletteOpen).toBe(false);
    });

    it('shows a theme without saving it, and drops it on Escape', () => {
        openThemesFromRoot();
        expect(active()).toHaveTextContent('Dusk');
        type('nord');
        shows('nord');
        expect(store().prefs.preset).toBe('dusk');
        expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();

        key('Escape');
        shows('dusk');
        expect(store().isPaletteOpen).toBe(true);
        expect(input()).toHaveValue('theme');
    });

    it('shows a theme under a moving pointer, but not under one that rests', () => {
        open('themes');
        const row = screen.getByRole('option', { name: /Nord/ });
        fireEvent.pointerMove(row, { clientX: 10, clientY: 10 });
        fireEvent.pointerMove(row, { clientX: 10, clientY: 10 });
        shows('dusk');
        fireEvent.pointerMove(row, { clientX: 11, clientY: 10 });
        shows('nord');
        expect(store().prefs.preset).toBe('dusk');
    });

    it('saves the picked theme once and closes', () => {
        const setItem = vi.spyOn(Storage.prototype, 'setItem');
        open('themes');
        type('catppuccin');
        key('Enter');
        expect(store()).toMatchObject({ isPaletteOpen: false, preview: null, prefs: { preset: 'catppuccin' } });
        expect(setItem.mock.calls.filter(([name]) => name === THEME_STORAGE_KEY)).toHaveLength(1);
        expect(JSON.parse(localStorage.getItem(THEME_STORAGE_KEY)!).preset).toBe('catppuccin');
        setItem.mockRestore();
    });

    it.each([['Backspace', {}], ['[', { metaKey: true }]])('goes back one page with %s and finds it as it was', (name, init) => {
        open();
        type('settings');
        key('Enter');
        key('ArrowDown');
        key('ArrowUp');
        key('Enter');
        expect(screen.getByRole('dialog', { name: 'Color theme' })).toBeInTheDocument();
        key(name, init);
        expect(screen.getAllByRole('option')).toHaveLength(2);
        key(name, init);
        expect(input()).toHaveValue('settings');
    });

    it('keeps the row that opened a page highlighted on the way back', () => {
        open();
        key('End');
        key('ArrowUp');
        key('ArrowUp');
        key('ArrowUp');
        expect(active()).toHaveTextContent('Color theme');
        key('Enter');
        key('Backspace');
        expect(active()).toHaveTextContent('Color theme');
    });

    it('hands over to the theme editor', () => {
        open('themes');
        fireEvent.click(screen.getByRole('option', { name: 'New custom theme' }));
        expect(store()).toMatchObject({ isPaletteOpen: false, isEditorOpen: true, editingThemeIndex: -1 });
    });

    it('says why another theme cannot be made', () => {
        const customThemes = Array.from({ length: MAX_CUSTOM_THEMES }, (_, i) =>
            makeCustomTheme(`custom-${i}`, `Mine ${i}`, seedDefault(), false));
        useThemeStore.setState({ prefs: { ...DEFAULT_PREFERENCES, customThemes } });
        open('themes');
        const row = screen.getByRole('option', { name: /New custom theme/ });
        expect(row).toHaveAttribute('aria-disabled', 'true');
        expect(row).toHaveTextContent('All 8 are in use');
        fireEvent.click(row);
        expect(store().isEditorOpen).toBe(false);
    });
});

describe('searchRows', () => {
    const search = (page: 'root' | 'themes', text: string) =>
        searchRows(paletteRows(page, DEFAULT_PREFERENCES, 'dark', true), text).map((row) => row.label);

    it('puts names before other words, and ignores accents', () => {
        expect(search('root', 'exp')).toEqual(['Experiment', 'Export for AI', 'Experiment numbers']);
        expect(search('root', 'gruv')).toEqual(['Color theme']);
        expect(search('root', 'evening')).toEqual(['Finish the day']);
        expect(search('themes', 'rose')).toEqual(['Rosé Pine']);
        expect(search('root', '')).not.toContain('Experiment numbers');
    });
});
