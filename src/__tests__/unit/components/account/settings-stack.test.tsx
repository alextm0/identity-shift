import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement, useState, useSyncExternalStore, type Ref } from 'react';
import { flushSync } from 'react-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsStack } from '@/components/account/settings-stack';
import { DEFAULT_SETTINGS } from '@/lib/user-settings';

const mocks = vi.hoisted(() => ({ changeSettings: vi.fn(), replace: vi.fn(), refresh: vi.fn(), release: new Map<string, (event: object, info: object) => void>() }));

// Pages do not move in jsdom: how each was last told to move is noted on it instead
vi.mock('framer-motion', async (original) => {
    const page = (tag: string) => function Moving({ ref, children, animate, transition, onDragEnd, ...props }: Record<string, unknown> & { ref?: Ref<HTMLElement> }) {
        const label = props['aria-label'] as string | undefined;
        if (label && onDragEnd) mocks.release.set(label, onDragEnd as (event: object, info: object) => void);
        const how = (transition as { duration?: number } | undefined)?.duration === 0 ? 'jump' : 'slide';
        const [move, setMove] = useState({ to: animate, how });
        if (move.to !== animate) setMove({ to: animate, how });
        const dom = Object.fromEntries(Object.entries(props).filter(([key]) => !/^(drag|initial$|style$|onDrag)/.test(key)));
        return createElement(tag, { ...dom, ref, 'data-moved': move.how }, children as never);
    };
    const real = await original<typeof import('framer-motion')>();
    const moving = { div: page('div'), section: page('section') };
    return { ...real, motion: new Proxy(real.motion, { get: (target, key: string) => moving[key as keyof typeof moving] ?? target[key as 'span'] }) };
});

// As Next.js does it: pushState and replaceState move usePathname, without asking the server
const listeners = new Set<() => void>();
const moved = () => listeners.forEach((listener) => listener());
vi.mock('next/navigation', () => ({
    usePathname: () => useSyncExternalStore(
        (listener) => {
            listeners.add(listener);
            // A browser draws the new address before the listeners added later have run
            const popped = () => flushSync(listener);
            window.addEventListener('popstate', popped);
            return () => { listeners.delete(listener); window.removeEventListener('popstate', popped); };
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
        const celebrate = screen.getByRole('switch', { name: 'Celebrate' });
        const before = celebrate.getAttribute('aria-checked');
        await tap(celebrate);

        await act(async () => { window.history.back(); });
        await waitFor(() => expect(window.location.pathname).toBe('/account/settings'));
        await act(async () => moved());
        await tap(screen.getByRole('link', { name: 'Today' }));

        expect(screen.getByRole('switch', { name: 'Celebrate' }).getAttribute('aria-checked')).not.toBe(before);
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

    const inside = async (name: string) => {
        await open('/account/settings');
        await tap(screen.getByRole('link', { name }));
        return screen.getAllByRole('region', { name })[0]; // the page itself, around what is on it
    };
    const arrive = async () => {
        await waitFor(() => expect(window.location.pathname).toBe('/account/settings'));
        await act(async () => moved());
    };

    it('lets the back button send a page away at once, without waiting for the address', async () => {
        const page = await inside('Vacations');

        fireEvent.click(within(page).getByRole('link', { name: 'Settings' }));

        expect(window.location.pathname).toBe('/account/settings/vacations');
        expect(page.hasAttribute('inert')).toBe(true);
        expect(page.dataset.moved).toBe('slide');
        await arrive();
        expect(page.hasAttribute('inert')).toBe(true);
    });

    it('does not slide again after the browser has shown the way back itself', async () => {
        const page = await inside('Vacations');

        await act(async () => { window.history.back(); });
        await arrive();

        expect(page.dataset.moved).toBe('jump');
    });

    it('goes back when a swipe is let go far enough, and stays when the browser takes the finger', async () => {
        await inside('Vacations');
        const back = vi.spyOn(window.history, 'back');
        const far = { offset: { x: 220, y: 0 }, velocity: { x: 0, y: 0 } };

        await act(async () => mocks.release.get('Vacations')!({ type: 'pointercancel' }, far));
        expect(back).not.toHaveBeenCalled();

        await act(async () => mocks.release.get('Vacations')!({ type: 'pointerup' }, far));
        expect(back).toHaveBeenCalledTimes(1);
        await arrive();
    });
});
