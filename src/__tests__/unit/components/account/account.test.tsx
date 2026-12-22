import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LogoutAllButton } from '@/components/account/logout-all-button';
import { SessionsList } from '@/components/account/sessions-list';

const mocks = vi.hoisted(() => ({ signOut: vi.fn(), list: vi.fn(), revoke: vi.fn(), revokeOthers: vi.fn() }));
vi.mock('@/lib/auth/client', () => ({ authClient: { signOut: mocks.signOut } }));
vi.mock('@/app/account/actions', () => ({
    getUserSessionsAction: mocks.list,
    revokeSessionAction: mocks.revoke,
    revokeOtherSessionsAction: mocks.revokeOthers,
}));

const session = (id: string, userAgent: string) =>
    ({ id, userAgent, ipAddress: null, createdAt: new Date(2026, 11, 1), expiresAt: new Date(2027, 0, 1) });
const here = session('here', 'Mozilla/5.0 Chrome/140 Safari/537');
const other = session('other', 'Mozilla/5.0 Chrome/140 Safari/537 Edg/140');

beforeEach(() => {
    vi.clearAllMocks();
    mocks.signOut.mockResolvedValue({ error: null });
    mocks.revokeOthers.mockResolvedValue({ success: true });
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
