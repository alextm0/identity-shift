import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { FinishEntry } from '@/components/today/finish-entry';

describe('the way to the end of the day, on Today', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());
    const at = (hour: number, minute = 0) => vi.setSystemTime(new Date(2026, 11, 23, hour, minute));
    const link = () => screen.queryByRole('link', { name: /Finish the day/ });

    it('is not there during the day, and comes when the evening does', () => {
        at(18, 59);
        render(<FinishEntry finishFrom={19} finished={false} />);
        expect(link()).toBeNull();
        act(() => { vi.advanceTimersByTime(61_000); });
        expect(link()).toHaveAttribute('href', '/dashboard/finish');
    });

    it('says when something to avoid will be counted as clean', () => {
        at(20);
        render(<FinishEntry finishFrom={19} finished={false} open={1} />);
        expect(screen.getByText('Also counts what you avoided as clean')).toBeInTheDocument();
    });

    it('says that the day is finished, whatever the hour', () => {
        at(9);
        render(<FinishEntry finishFrom={19} finished />);
        expect(screen.getByRole('link', { name: /Today is finished/ })).toHaveAttribute('href', '/dashboard/finish');
    });
});
