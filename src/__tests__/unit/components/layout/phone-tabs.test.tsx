import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppNav } from '@/components/layout/app-nav';
import { drag, inARow } from '@/__tests__/utils/drag';

const route = vi.hoisted(() => ({ pathname: '/dashboard/statistics' }));
vi.mock('next/navigation', () => ({ usePathname: () => route.pathname }));

const scrollTo = (y: number) => act(() => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
    fireEvent.scroll(window);
});
const tabs = () => screen.getAllByRole('navigation', { name: 'Main' }).at(-1)!;
const unfold = () => within(tabs()).getByLabelText('Show navigation');
const folded = () => !unfold().hasAttribute('inert');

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

    it('folds while reading down and comes back on the way up', () => {
        render(<AppNav />);
        scrollTo(60);
        expect(folded()).toBe(false);
        scrollTo(300);
        expect(folded()).toBe(true);
        expect(document.documentElement).toHaveAttribute('data-tabs-folded');
        scrollTo(290);
        expect(folded()).toBe(true);
        scrollTo(260);
        expect(folded()).toBe(false);
        expect(document.documentElement).not.toHaveAttribute('data-tabs-folded');
    });

    it('opens on a tap and hands the focus to the current tab', () => {
        render(<AppNav />);
        scrollTo(300);
        fireEvent.click(unfold());
        expect(folded()).toBe(false);
        expect(within(tabs()).getByRole('link', { name: 'Look back' })).toHaveFocus();
    });

    it('is open again on the next page', () => {
        const { rerender } = render(<AppNav />);
        scrollTo(300);
        route.pathname = '/dashboard/year';
        rerender(<AppNav />);
        expect(folded()).toBe(false);
    });
});

describe('choosing a tab', () => {
    beforeEach(() => {
        route.pathname = '/dashboard';
    });

    const tab = (name: string) => within(tabs()).getByRole('link', { name });
    const highlighted = () => tabs().querySelector('[data-tab-pill]')!.closest('[data-tab]')!.textContent;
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
});
