import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LogoutAllButton } from '@/components/account/logout-all-button';
import { SessionsList } from '@/components/account/sessions-list';
import { TodaySettings } from '@/components/account/today-settings';
import { SoundSettings } from '@/components/account/sound-settings';
import { DEFAULT_SETTINGS } from '@/lib/user-settings';

const mocks = vi.hoisted(() => ({
    signOut: vi.fn(),
    list: vi.fn(),
    revoke: vi.fn(),
    revokeOthers: vi.fn(),
    changeSettings: vi.fn(),
    playSound: vi.fn(),
}));
vi.mock('@/lib/auth/client', () => ({ authClient: { signOut: mocks.signOut } }));
vi.mock('@/app/account/actions', () => ({
    getUserSessionsAction: mocks.list,
    revokeSessionAction: mocks.revoke,
    revokeOtherSessionsAction: mocks.revokeOthers,
}));
vi.mock('@/actions/settings', () => ({ changeSettingsAction: mocks.changeSettings }));
vi.mock('@/lib/sound/player', () => ({ playSound: mocks.playSound }));

const session = (id: string, userAgent: string) =>
    ({ id, userAgent, ipAddress: null, createdAt: new Date(2026, 11, 1), expiresAt: new Date(2027, 0, 1) });
const here = session('here', 'Mozilla/5.0 Chrome/140 Safari/537');
const other = session('other', 'Mozilla/5.0 Chrome/140 Safari/537 Edg/140');

beforeEach(() => {
    vi.clearAllMocks();
    mocks.signOut.mockResolvedValue({ error: null });
    mocks.revokeOthers.mockResolvedValue({ success: true });
    mocks.changeSettings.mockResolvedValue({ success: true });
});

describe('LogoutAllButton', () => {
    it('signs out only after the question is answered', async () => {
        render(<LogoutAllButton />);
        fireEvent.click(screen.getByRole('button', { name: 'Sign out everywhere' }));
        expect(mocks.signOut).not.toHaveBeenCalled();
        const dialog = screen.getByRole('dialog', { name: 'Sign out everywhere?' });
        fireEvent.click(within(dialog).getByRole('button', { name: 'Sign out everywhere' }));
        await waitFor(() => expect(mocks.signOut).toHaveBeenCalledOnce());
        expect(mocks.revokeOthers).toHaveBeenCalledBefore(mocks.signOut);
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });

    it('stays signed in when the other devices could not be signed out', async () => {
        mocks.revokeOthers.mockResolvedValue({ success: false, error: 'Failed to revoke other sessions' });
        render(<LogoutAllButton />);
        fireEvent.click(screen.getByRole('button', { name: 'Sign out everywhere' }));
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sign out everywhere' }));
        await waitFor(() => expect(mocks.revokeOthers).toHaveBeenCalledOnce());
        expect(mocks.signOut).not.toHaveBeenCalled();
    });
});

describe('SessionsList', () => {
    it('marks this device and removes the session that is revoked', async () => {
        mocks.list.mockResolvedValueOnce({ success: true, data: { sessions: [other, here] } });
        mocks.list.mockResolvedValueOnce({ success: true, data: { sessions: [here] } });
        mocks.revoke.mockResolvedValue({ success: true });
        render(<SessionsList currentId="here" />);
        expect(await screen.findByText('This device, since Dec 1, 2026')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Revoke Edge/ }));
        await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1));
        expect(mocks.revoke).toHaveBeenCalledExactlyOnceWith('other');
    });

    it('says when the sessions did not load', async () => {
        mocks.list.mockResolvedValue({ success: false, error: 'Failed to fetch user sessions' });
        render(<SessionsList currentId="here" />);
        expect(await screen.findByText(/did not load/)).toBeInTheDocument();
    });
});

describe('TodaySettings', () => {
    it('does not play sound when another switch is turned on', async () => {
        render(<TodaySettings initial={{ ...DEFAULT_SETTINGS, celebrate: false }} />);
        fireEvent.click(screen.getByRole('switch', { name: 'Celebrate' }));
        expect(mocks.playSound).not.toHaveBeenCalled();
        await waitFor(() => expect(mocks.changeSettings).toHaveBeenCalledWith({ celebrate: true }));
    });
});

describe('SoundSettings', () => {
    it('plays when it is turned on, and stays silent when it is turned off', async () => {
        const { unmount } = render(<SoundSettings initial={{ ...DEFAULT_SETTINGS, sounds: false }} />);
        expect(screen.queryByRole('radio')).toBeNull();
        fireEvent.click(screen.getByRole('switch', { name: 'Sounds' }));
        expect(mocks.playSound).toHaveBeenCalledExactlyOnceWith('soft');
        await waitFor(() => expect(mocks.changeSettings).toHaveBeenCalledWith({ sounds: true }));
        unmount();

        vi.clearAllMocks();
        mocks.changeSettings.mockResolvedValue({ success: true });
        render(<SoundSettings initial={DEFAULT_SETTINGS} />);
        fireEvent.click(screen.getByRole('switch', { name: 'Sounds' }));
        expect(mocks.playSound).not.toHaveBeenCalled();
        await waitFor(() => expect(mocks.changeSettings).toHaveBeenCalledWith({ sounds: false }));
    });

    it('plays a sound when it is picked, and changes only its own action', async () => {
        mocks.changeSettings.mockResolvedValue({ success: true });
        render(<SoundSettings initial={DEFAULT_SETTINGS} />);
        const done = screen.getByRole('group', { name: 'Day finished' });
        expect(within(done).getByRole('radio', { name: 'Rise' })).toBeChecked();
        fireEvent.click(within(done).getByRole('radio', { name: 'Harp' }));
        expect(mocks.playSound).toHaveBeenCalledExactlyOnceWith('harp');
        await waitFor(() => expect(mocks.changeSettings).toHaveBeenCalledWith({ tones: { ...DEFAULT_SETTINGS.tones, dayDone: 'harp' } }));
        expect(within(done).getByRole('radio', { name: 'Harp' })).toBeChecked();
    });
});
