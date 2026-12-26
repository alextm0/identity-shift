import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useSyncExternalStore } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsStack } from '@/components/account/settings-stack';
import { DEFAULT_SETTINGS } from '@/lib/user-settings';

const mocks = vi.hoisted(() => ({ changeSettings: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));

// As Next.js does it: pushState and replaceState move usePathname, without asking the server
const listeners = new Set<() => void>();
const moved = () => listeners.forEach((listener) => listener());
vi.mock('next/navigation', () => ({
    usePathname: () => useSyncExternalStore(
        (listener) => {
            listeners.add(listener);
            window.addEventListener('popstate', listener);
            return () => { listeners.delete(listener); window.removeEventListener('popstate', listener); };
        },
        () => window.location.pathname,
    ),
    useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh, push: vi.fn() }),
}));
vi.mock('@/lib/auth/client', () => ({ authClient: { signOut: vi.fn() } }));
vi.mock('@/app/account/actions', () => ({
    getUserSessionsAction: vi.fn(async () => ({ success: true, sessions: [] })),
    revokeSessionAction: vi.fn(),
    revokeOtherSessionsAction: vi.fn(),
}));
vi.mock('@/actions/settings', () => ({ changeSettingsAction: mocks.changeSettings, addDaysOffAction: vi.fn(), endDaysOffAction: vi.fn() }));
vi.mock('@/lib/sound/player', () => ({ playSound: vi.fn() }));

const data = { settings: DEFAULT_SETTINGS, today: '2026-12-26', name: 'Sam', email: 'sam@example.com', sessionId: 'here' };

async function open(path: string, value: typeof data | null = data) {
    window.history.replaceState(null, '', path);
    const promise = Promise.resolve(value);
    await act(async () => { render(<SettingsStack data={promise} />); });
}

const tap = async (element: HTMLElement) => { await act(async () => { fireEvent.click(element); moved(); }); };

beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
    mocks.changeSettings.mockResolvedValue({ success: true });
});

describe('SettingsStack', () => {
    it('opens a page on the spot, without asking the server for it', async () => {
        await open('/account/settings');
        const push = vi.spyOn(window.history, 'pushState');

        await tap(screen.getByRole('link', { name: 'Vacations' }));

        expect(push).toHaveBeenCalledWith(null, '', '/account/settings/vacations');
        expect(screen.getByRole('heading', { level: 1, name: 'Vacations' })).toBeTruthy();
        expect(mocks.replace).not.toHaveBeenCalled();
    });

    it('keeps what was changed when the page is left and opened again', async () => {
        await open('/account/settings');
        await tap(screen.getByRole('link', { name: 'Today' }));
        const sounds = screen.getByRole('switch', { name: 'Sounds' });
        const before = sounds.getAttribute('aria-checked');
        await tap(sounds);

        await act(async () => { window.history.back(); });
        await waitFor(() => expect(window.location.pathname).toBe('/account/settings'));
        await act(async () => moved());
        await tap(screen.getByRole('link', { name: 'Today' }));

        expect(screen.getByRole('switch', { name: 'Sounds' }).getAttribute('aria-checked')).not.toBe(before);
    });

    it('goes back to the menu from a page that was opened by its address', async () => {
        await open('/account/settings/account');
        const page = screen.getByRole('region', { name: 'Account' });
        expect(within(page).getByText('sam@example.com')).toBeTruthy();

        await tap(within(page).getByRole('link', { name: 'Settings' }));

        expect(window.location.pathname).toBe('/account/settings');
        expect(await screen.findByRole('searchbox', { name: 'Search settings' })).toBeTruthy();
    });

    it('leads to sign-in without a session', async () => {
        await open('/account/settings/today', null);
        expect(mocks.replace).toHaveBeenCalledWith('/auth/sign-in');
    });
});
