import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { PromiseDays } from '@/components/today/promise-days';
import { drag, inARow } from '@/__tests__/utils/drag';

const days = [
    { key: '2026-12-01', state: 'kept' as const },
    { key: '2026-12-02', state: 'missed' as const },
    { key: '2026-12-03', state: 'unknown' as const },
];

const show = () => {
    render(<PromiseDays label="Read" days={days} />);
    const grid = screen.getByRole('img', { name: /Read:/ });
    inARow([...grid.children]);
    return grid;
};

describe('reading the history squares', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('names the day under a sliding finger, and lets the name go after a moment', () => {
        const grid = show();
        drag(grid, [[20, 10], [60, 10], [75, 12]]);
        expect(screen.getByText('Wed 2 Dec, missed')).toBeInTheDocument();
        act(() => { vi.advanceTimersByTime(3000); });
        expect(screen.queryByText(/2 Dec/)).toBeNull();
    });

    it('names the day that was tapped', () => {
        const grid = show();
        fireEvent.click(grid.children[2], { clientX: 125, clientY: 10, detail: 1 });
        expect(screen.getByText('Thu 3 Dec, not logged')).toBeInTheDocument();
    });
});
