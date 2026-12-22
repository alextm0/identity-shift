import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppearanceSettings } from '@/components/theme/appearance-settings';
import { seedDefault } from '@/lib/theme/presets';
import { DEFAULT_PREFERENCES, MAX_CUSTOM_THEMES, makeCustomTheme } from '@/lib/theme/storage';
import { useThemeStore } from '@/lib/theme/use-theme-store';

const store = () => useThemeStore.getState();
const radio = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name });
const mine = (count: number) => Array.from({ length: count }, (_, i) =>
    makeCustomTheme(`custom-${i + 1}`, `Mine ${i + 1}`, { ...seedDefault(), mode: 'light' }, false));

beforeEach(() => {
    localStorage.clear();
    useThemeStore.setState(useThemeStore.getInitialState(), true);
});

describe('AppearanceSettings', () => {
    it('saves every choice', () => {
        render(<AppearanceSettings />);
        fireEvent.click(radio('Nord'));
        fireEvent.click(radio('Auto'));
        fireEvent.click(radio('Compact'));
        fireEvent.click(screen.getByRole('switch', { name: 'Tint surfaces' }));
        expect(store().prefs).toMatchObject({ preset: 'nord', mode: 'auto', density: 'compact', tintSurfaces: false });
    });

    it('says why tinting does nothing for Neutral', () => {
        useThemeStore.setState({ prefs: { ...DEFAULT_PREFERENCES, preset: 'neutral' } });
        render(<AppearanceSettings />);
        const tint = screen.getByRole('switch', { name: 'Tint surfaces' });
        expect(tint).toBeDisabled();
        expect(tint).toHaveAccessibleDescription('Neutral has no color to add.');
    });

    it('shows the mode of a saved theme and opens that theme for editing', () => {
        useThemeStore.setState({ prefs: { ...DEFAULT_PREFERENCES, customThemes: mine(2) } });
        render(<AppearanceSettings />);
        expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
        fireEvent.click(radio('Mine 2'));
        expect(radio('Light')).toBeChecked();
        fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
        expect(store()).toMatchObject({ isEditorOpen: true, editingThemeIndex: 1 });
    });

    it('locks the choices that would throw away colours being edited', () => {
        render(<AppearanceSettings />);
        act(() => store().openEditor(-1));
        expect(radio('Nord')).toBeDisabled();
        expect(radio('Light')).toBeDisabled();
        expect(screen.getByRole('button', { name: 'New theme' })).toBeDisabled();
    });

    it('explains why no more themes fit', () => {
        useThemeStore.setState({ prefs: { ...DEFAULT_PREFERENCES, customThemes: mine(MAX_CUSTOM_THEMES) } });
        render(<AppearanceSettings />);
        const add = screen.getByRole('button', { name: 'New theme' });
        expect(add).toBeDisabled();
        expect(add).toHaveAccessibleDescription('You can keep 8 themes. Delete one to make another.');
    });
});
