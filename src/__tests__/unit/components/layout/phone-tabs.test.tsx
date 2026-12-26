import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppNav } from '@/components/layout/app-nav';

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

    it('lists four places and the menu, and marks the current one', () => {
        render(<AppNav />);
        expect(within(tabs()).getAllByRole('link').map((l) => l.textContent)).toEqual(['Today', 'Experiment', 'Look back', 'Year']);
        // Statistics is one of the pages that look back
        expect(within(tabs()).getByRole('link', { current: 'page' })).toHaveTextContent('Look back');
        expect(within(tabs()).getByRole('button', { name: 'Menu' })).toBeInTheDocument();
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
