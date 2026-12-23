import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { NewDay } from '@/components/today/new-day';

const reload = vi.fn();
const real = window.location;

describe('Today, left open into the next day', () => {
    beforeEach(() => {
        vi.useFakeTimers({ now: new Date('2026-12-23T23:59:00') });
        reload.mockClear();
        sessionStorage.clear();
        Object.defineProperty(window, 'location', { configurable: true, value: { ...real, reload } });
    });
    afterEach(() => {
        vi.useRealTimers();
        Object.defineProperty(window, 'location', { configurable: true, value: real });
    });

    const later = (minutes: number) => act(() => vi.advanceTimersByTimeAsync(minutes * 60_000));

    it('loads again once the day has moved on, and only once', async () => {
        const { unmount } = render(<NewDay day="2026-12-23" />);
        await later(0);
        expect(reload).not.toHaveBeenCalled();
        await later(2);
        expect(reload).toHaveBeenCalledTimes(1);
        // The server still says the same day: ask, do not go round
        unmount();
        render(<NewDay day="2026-12-23" />);
        await later(1);
        expect(reload).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('button', { name: 'Show today' })).toBeTruthy();
    });

    it('asks first while something is being written', async () => {
        render(<><div data-unsaved="true" /><NewDay day="2026-12-22" /></>);
        await later(0);
        expect(reload).not.toHaveBeenCalled();
        expect(screen.getByText('It is a new day. This page is still the one before.')).toBeTruthy();
    });
});
