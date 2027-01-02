import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppNav } from '@/components/layout/app-nav';
import { drag, inARow } from '@/__tests__/utils/drag';

const route = vi.hoisted(() => ({ pathname: '/dashboard/statistics' }));
vi.mock('next/navigation', () => ({ usePathname: () => route.pathname, useRouter: () => ({ push: vi.fn() }) }));

const scrollTo = (y: number) => act(() => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
    fireEvent.scroll(window);
});
const tabs = () => screen.getAllByRole('navigation', { name: 'Main' }).at(-1)!;

describe('the phone tabs', () => {
    beforeEach(() => {
        route.pathname = '/dashboard/statistics';
        Object.defineProperty(document.documentElement, 'scrollHeight', { value: 4000, configurable: true });
        Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
    });
    afterEach(() => Reflect.deleteProperty(document.documentElement, 'scrollHeight'));

    it('lists five places, and marks the current one', () => {
        render(<AppNav />);
        expect(within(tabs()).getAllByRole('link').map((l) => l.textContent)).toEqual(['Today', 'Experiment', 'Look back', 'Year', 'Settings']);
        // Statistics is one of the pages that look back
        expect(within(tabs()).getByRole('link', { current: 'page' })).toHaveTextContent('Look back');
        expect(within(tabs()).queryByRole('button', { name: 'Menu' })).toBeNull();
    });

    it.each(['/account/settings/vacations', '/account/security', '/dashboard/import', '/dashboard/export', '/docs'])(
        'counts %s as part of Settings', (pathname) => {
            route.pathname = pathname;
            render(<AppNav />);
            expect(within(tabs()).getByRole('link', { current: 'page' })).toHaveTextContent('Settings');
        });

    it('steps back while reading down and comes forward on the way up, with every tab in reach', async () => {
        render(<AppNav />);
        const isBack = () => tabs().style.transform.includes('scale(0.8');
        scrollTo(60);
        scrollTo(400);
        await waitFor(() => expect(isBack()).toBe(true));
        for (const link of within(tabs()).getAllByRole('link')) expect(link.closest('[inert]')).toBeNull();
        scrollTo(200);
        await waitFor(() => expect(isBack()).toBe(false));
    });

    it('stands in full on the next page', async () => {
        const { rerender } = render(<AppNav />);
        scrollTo(400);
        await waitFor(() => expect(tabs().style.transform).toContain('scale(0.8'));
        route.pathname = '/dashboard/year';
        rerender(<AppNav />);
        await waitFor(() => expect(tabs().style.transform).not.toContain('scale(0.8'));
    });
});

describe('choosing a tab', () => {
    beforeEach(() => {
        route.pathname = '/dashboard';
    });

    const tab = (name: string) => within(tabs()).getByRole('link', { name });
    const highlighted = () => tabs().querySelector('[data-lit]')!.textContent;
    /** jsdom cannot go to another page, so the tap is only counted. */
    const counted = (element: HTMLElement) => {
        const clicks = vi.fn((event: Event) => event.preventDefault());
        element.addEventListener('click', clicks);
        return clicks;
    };

    it('moves the highlight the moment it is tapped, before the page has come', () => {
        const { rerender } = render(<AppNav />);
        counted(tab('Look back'));
        expect(highlighted()).toBe('Today');
        fireEvent.click(tab('Look back'));
        expect(highlighted()).toBe('Look back');
        expect(within(tabs()).getByRole('link', { current: 'page' })).toHaveTextContent('Today');
        route.pathname = '/dashboard/year';
        rerender(<AppNav />);
        expect(highlighted()).toBe('Year');
        // Coming back the browser's way must not bring the old tap with it
        route.pathname = '/dashboard';
        rerender(<AppNav />);
        expect(highlighted()).toBe('Today');
    });

    it('opens the tab a finger slides to', () => {
        render(<AppNav />);
        const items = [...tabs().querySelectorAll<HTMLElement>('[data-tab]')];
        inARow(items, 70, 60);
        const year = counted(tab('Year'));
        const lookBack = counted(tab('Look back'));
        drag(items[0], [[35, 30], [100, 30], [245, 32]], { release: false });
        expect(highlighted()).toBe('Year');
        expect(year).not.toHaveBeenCalled();
        fireEvent.pointerUp(items[0], { clientX: 245, clientY: 32, pointerId: 1 });
        expect(year).toHaveBeenCalledTimes(1);
        expect(lookBack).not.toHaveBeenCalled();
    });

    it('follows a thumb that sets off at a slant', () => {
        render(<AppNav />);
        const items = [...tabs().querySelectorAll<HTMLElement>('[data-tab]')];
        inARow(items, 70, 60);
        const lookBack = counted(tab('Look back'));
        drag(items[0], [[35, 40], [40, 28], [60, 14], [175, 10]]);
        expect(lookBack).toHaveBeenCalledTimes(1);
    });

    it('stays where it was when the finger leaves the bar upwards', async () => {
        render(<AppNav />);
        const items = [...tabs().querySelectorAll<HTMLElement>('[data-tab]')];
        inARow(items, 70, 60);
        const clicks = items.map(counted);
        drag(items[0], [[35, 30], [245, 30], [245, -120]], { release: false });
        expect(highlighted()).toBe('Today');
        fireEvent.pointerUp(items[0], { clientX: 245, clientY: -120, pointerId: 1 });
        for (const click of clicks) expect(click).not.toHaveBeenCalled();
    });
});
