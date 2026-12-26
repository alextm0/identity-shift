import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { useThemeStore } from '@/lib/theme/use-theme-store';

const route = vi.hoisted(() => ({ pathname: '/dashboard/weekly' }));
vi.mock('next/navigation', () => ({ usePathname: () => route.pathname }));

const OLD_LOOK = /bg-blooms|bloom-|animate-pulse|backdrop-blur|focus-violet|font-bold|font-serif|uppercase/;

beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.sidebar;
    route.pathname = '/dashboard/weekly';
    useThemeStore.setState(useThemeStore.getInitialState(), true);
});

const sidebar = () => screen.getByRole('complementary');

describe('DashboardShell', () => {
    it('links to every place and marks the current one', () => {
        const { container } = render(<DashboardShell>Content</DashboardShell>);
        const links = within(sidebar()).getAllByRole('link').slice(1);
        expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
            ['Today', '/dashboard'],
            ['Experiment', '/dashboard/sprint'],
            ['Year', '/dashboard/year'],
            ['Days', '/dashboard/days'],
            ['Week', '/dashboard/weekly'],
            ['Month', '/dashboard/monthly'],
            ['Statistics', '/dashboard/statistics'],
            ['Import', '/dashboard/import'],
            ['Export for AI', '/dashboard/export'],
            ['Manifesto', '/docs'],
            ['Settings', '/account/settings'],
        ]);
        expect(links.filter((link) => link.getAttribute('aria-current') === 'page')).toEqual([links[4]]);
        expect(screen.getByRole('main')).toHaveTextContent('Content');
        expect(container.innerHTML).not.toMatch(OLD_LOOK);
    });

    it('marks Today only on Today', () => {
        route.pathname = '/dashboard';
        render(<DashboardShell>Content</DashboardShell>);
        const current = within(sidebar()).getAllByRole('link', { current: 'page' });
        expect(current.map((link) => link.textContent)).toEqual(['Today']);
    });

    it('keeps Today marked while the day is being finished', () => {
        route.pathname = '/dashboard/finish';
        render(<DashboardShell>Content</DashboardShell>);
        const current = within(sidebar()).getAllByRole('link', { current: 'page' });
        expect(current.map((link) => link.textContent)).toEqual(['Today']);
    });

    it('marks Year on the plan and the review too', () => {
        for (const pathname of ['/dashboard/planning/view', '/review/2026']) {
            route.pathname = pathname;
            const { unmount } = render(<DashboardShell>Content</DashboardShell>);
            const current = within(sidebar()).getAllByRole('link', { current: 'page' });
            expect(current.map((link) => link.textContent)).toEqual(['Year']);
            unmount();
        }
    });

    it('opens the palette from the sidebar', async () => {
        render(<DashboardShell>Content</DashboardShell>);
        await userEvent.click(within(sidebar()).getByRole('button', { name: 'Search' }));
        expect(useThemeStore.getState()).toMatchObject({ isPaletteOpen: true, paletteInitialPage: 'root' });
    });

    it('folds the sidebar and remembers it', async () => {
        render(<DashboardShell>Content</DashboardShell>);
        await userEvent.click(screen.getByRole('button', { name: 'Fold sidebar' }));
        expect(document.documentElement.dataset.sidebar).toBe('rail');
        expect(localStorage.getItem('identity-shift.sidebar')).toBe('rail');
        const open = screen.getByRole('button', { name: 'Open sidebar' });
        expect(open).toHaveAttribute('aria-expanded', 'false');
        await userEvent.click(open);
        expect(document.documentElement.dataset.sidebar).toBeUndefined();
    });

    it('opens the phone menu and searches from it', async () => {
        render(<DashboardShell>Content</DashboardShell>);
        await userEvent.click(screen.getByRole('button', { name: 'Menu' }));
        const menu = screen.getByRole('dialog', { name: 'Menu' });
        expect(within(menu).getAllByRole('link').map((link) => link.textContent)).toEqual([
            'Import', 'Export for AI', 'Manifesto', 'Settings',
        ]);
        await userEvent.click(within(menu).getByRole('button', { name: 'Search' }));
        expect(screen.queryByRole('dialog', { name: 'Menu' })).toBeNull();
        expect(useThemeStore.getState().isPaletteOpen).toBe(true);
    });

    it('switches between the pages that look back, only on those pages', () => {
        const nav = () => screen.queryByRole('navigation', { name: 'Look back' });
        const { rerender } = render(<DashboardShell>Content</DashboardShell>);
        expect(within(nav()!).getAllByRole('link').map((link) => link.textContent)).toEqual(['Days', 'Week', 'Month', 'Statistics']);
        expect(within(nav()!).getByRole('link', { current: 'page' })).toHaveTextContent('Week');
        // The questions of the weekly review are a task of their own
        route.pathname = '/dashboard/weekly/review';
        rerender(<DashboardShell>Content</DashboardShell>);
        expect(nav()).toBeNull();
    });
});
