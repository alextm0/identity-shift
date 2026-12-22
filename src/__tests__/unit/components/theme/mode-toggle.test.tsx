import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { ModeToggle } from '@/components/theme/mode-toggle';
import { useThemeStore } from '@/lib/theme/use-theme-store';

beforeEach(() => {
    localStorage.clear();
    useThemeStore.setState(useThemeStore.getInitialState(), true);
});

describe('ModeToggle', () => {
    it('says what it does, switches the mode and keeps the theme', async () => {
        useThemeStore.getState().selectPreset('nord');
        useThemeStore.getState().setMode('dark');
        render(<ModeToggle />);

        await userEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));

        expect(screen.getByRole('button', { name: 'Switch to dark mode' })).toBeInTheDocument();
        expect(useThemeStore.getState().prefs).toMatchObject({ mode: 'light', preset: 'nord' });
    });
});
