import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { exportUserDataAction } from '@/actions/export';
import { SettingsMenu } from '@/components/account/settings-menu';
import { useThemeStore } from '@/lib/theme/use-theme-store';

vi.mock('@/actions/export', () => ({ exportUserDataAction: vi.fn() }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

const links = () => screen.queryAllByRole('link').map((l) => [l.textContent, l.getAttribute('href')]);
const search = (text: string) => fireEvent.change(screen.getByRole('searchbox', { name: 'Search settings' }), { target: { value: text } });

describe('the settings menu', () => {
    beforeEach(() => vi.clearAllMocks());

    it('lists every place in groups', () => {
        render(<SettingsMenu />);
        expect(links()).toEqual([
            ['Today', '/account/settings/today'],
            ['Appearance', '/account/settings/appearance'],
            ['Sounds', '/account/settings/sounds'],
            ['Vacations', '/account/settings/vacations'],
            ['Import', '/dashboard/import'],
            ['Export for AI', '/dashboard/export'],
            ['Manifesto', '/docs'],
            ['Privacy', '/privacy'],
            ['Account', '/account/settings/account'],
        ]);
        expect(within(screen.getByRole('list', { name: 'Your data' })).getByRole('button', { name: 'Backup (JSON)' })).toBeEnabled();
    });

    it('finds a place by what is in it', () => {
        render(<SettingsMenu />);
        search('grit');
        expect(links()).toEqual([['Import', '/dashboard/import']]);
        search('Holiday');
        expect(links()).toEqual([['Vacations', '/account/settings/vacations']]);
        search('sounds');
        expect(links()).toEqual([['Sounds', '/account/settings/sounds']]);
        search('zzz');
        expect(links()).toEqual([]);
        expect(screen.getByText('Nothing matches “zzz”.')).toBeInTheDocument();
    });

    it('opens the search of the whole app, which a phone has no other button for', () => {
        render(<SettingsMenu />);
        fireEvent.click(screen.getByRole('button', { name: 'Search the app' }));
        expect(useThemeStore.getState().isPaletteOpen).toBe(true);
    });

    it('downloads the backup from its row', async () => {
        vi.mocked(exportUserDataAction).mockRejectedValue(new Error('offline'));
        render(<SettingsMenu />);
        fireEvent.click(screen.getByRole('button', { name: 'Backup (JSON)' }));
        await waitFor(() => expect(exportUserDataAction).toHaveBeenCalledOnce());
    });
});
